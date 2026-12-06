import { getStore } from '@netlify/blobs';
import { createHash, pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const config = {
    path: ['/api/login', '/api/posts', '/api/posts/:id', '/api/photos',
        '/api/admin/:resource', '/api/admin/:resource/:id', '/media/:id', '/dashboard.html']
};

const ROOT = process.cwd();
const DB_KEY = 'church.sqlite3';
const MAX_IMAGE = 4 * 1024 * 1024;
const SESSION_SECONDS = 8 * 3600;
const privateHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

function json(data, status = 200, headers = {}) {
    return Response.json(data, { status, headers: { ...privateHeaders, ...headers } });
}

function problem(status, error) {
    return json({ error }, status);
}

function hash(value) {
    return createHash('sha256').update(value).digest('hex');
}

function passwordHash(password, salt) {
    return pbkdf2Sync(password, Buffer.from(salt, 'hex'), 600_000, 32, 'sha256');
}

function cookie(token, age) {
    return { 'Set-Cookie': `church_session=${token}; Max-Age=${age}; Path=/; Secure; HttpOnly; SameSite=Strict` };
}

function sessionHash(request) {
    const value = request.headers.get('Cookie')?.match(/(?:^|;\s*)church_session=([\w-]{40,60})(?:;|$)/)?.[1];
    return value ? hash(value) : '';
}

function initialize(db, seed) {
    db.exec(`
        CREATE TABLE images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, legacy INTEGER NOT NULL);
        CREATE TABLE posts (
            id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, published_at TEXT NOT NULL,
            cover TEXT REFERENCES images(id), translations TEXT NOT NULL
        );
        CREATE TABLE photos (
            id TEXT PRIMARY KEY REFERENCES images(id), sort_key TEXT NOT NULL
        );
        CREATE TABLE admins (email TEXT PRIMARY KEY, salt TEXT NOT NULL, password TEXT NOT NULL);
        CREATE TABLE sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
        CREATE TABLE login_attempts (client TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
    `);
    for (const { id, mime } of seed.images) db.prepare('INSERT INTO images VALUES (?, ?, 1)').run(id, mime);
    for (const p of seed.posts) {
        db.prepare('INSERT INTO posts VALUES (?, ?, ?, ?, ?, ?)')
            .run(p.id, p.title, p.body, p.published_at, p.cover, p.translations);
    }
    for (const { id, sort_key } of seed.photos) db.prepare('INSERT INTO photos VALUES (?, ?)').run(id, sort_key);
}

function seedData() {
    return readFile(join(ROOT, 'netlify/seed/content.json'), 'utf8').then(JSON.parse);
}

// One SQLite snapshot per update. The ETag ensures simultaneous invocations cannot overwrite changes.
async function useDatabase(store, operation) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const snapshot = await store.getWithMetadata(DB_KEY, { type: 'arrayBuffer', consistency: 'strong' });
        const folder = await mkdtemp(join(tmpdir(), 'church-'));
        const path = join(folder, DB_KEY);
        let db;
        try {
            if (snapshot) await writeFile(path, Buffer.from(snapshot.data));
            db = new DatabaseSync(path);
            db.exec('PRAGMA foreign_keys = ON');
            if (!snapshot) initialize(db, await seedData());
            const { response, changed = false, removed = [] } = await operation(db);
            db.close();
            db = undefined;
            if (!changed && snapshot) return { response, removed };
            const version = snapshot ? { onlyIfMatch: snapshot.etag } : { onlyIfNew: true };
            if ((await store.set(DB_KEY, await readFile(path), version)).modified) return { response, removed };
        } finally {
            db?.close();
            await rm(folder, { recursive: true, force: true });
        }
    }
    return { response: problem(503, 'Please retry'), removed: [] };
}

function authorized(db, token, now) {
    return Boolean(token && db.prepare('SELECT 1 FROM sessions WHERE token = ? AND expires > ?').get(token, now));
}

function login(db, body, client, token, now, production) {
    if (typeof body?.email !== 'string' || typeof body.password !== 'string') {
        return { response: problem(400, 'Invalid request') };
    }
    const email = body.email.trim().toLowerCase();
    const attempts = db.prepare('SELECT count FROM login_attempts WHERE client = ? AND expires > ?').get(client, now);
    if (attempts?.count >= 10) return { response: problem(429, 'Too many login attempts') };
    const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
    const setupPassword = process.env.CHURCH_ADMIN_PASSWORD;
    const setupEmail = process.env.CHURCH_ADMIN_EMAIL?.trim().toLowerCase();
    const resetId = process.env.CHURCH_ADMIN_RESET_ID?.trim();
    const configured = production && setupPassword?.length >= 12 && email === setupEmail;
    const setup = configured && !db.prepare('SELECT 1 FROM admins LIMIT 1').get();
    let recoveryAccount;
    let recoveryStatus = !production ? 'not-production'
        : !setupEmail ? 'missing-admin-email'
        : !setupPassword ? 'missing-admin-password'
        : setupPassword.length < 12 ? 'password-too-short'
        : email !== setupEmail ? 'submitted-email-differs-from-config'
        : !resetId || resetId.length > 128 ? 'missing-or-invalid-reset-id'
        : 'ready';
    if (recoveryStatus === 'ready') {
        const accounts = db.prepare('SELECT email FROM admins LIMIT 2').all();
        const target = admin ?? (accounts.length === 1 ? accounts[0] : null);
        db.exec('CREATE TABLE IF NOT EXISTS admin_recoveries (id TEXT PRIMARY KEY)');
        if (!target) recoveryStatus = setup ? 'initial-setup' : 'no-unambiguous-admin-account';
        else if (db.prepare('SELECT 1 FROM admin_recoveries WHERE id = ?').get(resetId)) {
            recoveryStatus = 'reset-id-already-used';
        } else recoveryAccount = target.email;
    }
    const salt = setup || recoveryAccount ? randomBytes(16).toString('hex') : undefined;
    const actual = passwordHash(body.password, salt ?? admin?.salt ?? '0'.repeat(32));
    const useConfiguredPassword = salt && timingSafeEqual(actual, passwordHash(setupPassword, salt));
    const valid = useConfiguredPassword || (admin && !recoveryAccount
        && timingSafeEqual(actual, Buffer.from(admin.password, 'hex')));
    db.prepare('DELETE FROM login_attempts WHERE expires <= ?').run(now);
    if (!valid) {
        const reason = setup || recoveryStatus === 'ready' ? 'submitted-password-differs-from-config' : recoveryStatus;
        console.info('Admin login rejected:', reason);
        db.prepare(`INSERT INTO login_attempts VALUES (?, 1, ?)
            ON CONFLICT(client) DO UPDATE SET count = count + 1`).run(client, now + 300);
        return { response: problem(401, 'Invalid email or password'), changed: true };
    }
    if (setup) db.prepare('INSERT INTO admins VALUES (?, ?, ?)').run(email, salt, actual.toString('hex'));
    if (recoveryAccount) {
        db.prepare('UPDATE admins SET email = ?, salt = ?, password = ? WHERE email = ?')
            .run(email, salt, actual.toString('hex'), recoveryAccount);
        db.prepare('INSERT INTO admin_recoveries VALUES (?)').run(resetId);
        db.exec('DELETE FROM sessions');
    }
    db.prepare('DELETE FROM login_attempts WHERE client = ?').run(client);
    db.prepare('DELETE FROM sessions WHERE expires <= ? OR token = ?').run(now, token);
    const next = randomBytes(32).toString('base64url');
    db.prepare('INSERT INTO sessions VALUES (?, ?)').run(hash(next), now + SESSION_SECONDS);
    return { response: json({}, 200, cookie(next, SESSION_SECONDS)), changed: true };
}

function readPost(row, language, admin) {
    const { cover, translations, ...post } = row;
    const localized = JSON.parse(translations);
    post.cover_url = cover ? '/media/' + cover : null;
    post.lang = 'uk';
    if (admin) post.translations = localized;
    else if (Object.hasOwn(localized, language)) Object.assign(post, localized[language], { lang: language });
    return post;
}

function readContent(db, resource, id, params, admin) {
    const parsedLimit = Number.parseInt(params.get('limit') ?? '24', 10);
    const parsedOffset = Number.parseInt(params.get('offset') ?? '0', 10);
    const limit = Math.max(1, Math.min(200, parsedLimit || 24));
    const offset = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, parsedOffset || 0));
    const language = params.get('lang') ?? 'uk';
    if (resource === 'posts') {
        if (id) {
            const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(id);
            return row ? json(readPost(row, language, admin)) : problem(404, 'Not found');
        }
        const rows = db.prepare('SELECT * FROM posts ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?')
            .all(limit, offset);
        return json(rows.map(row => readPost(row, language, admin)));
    }
    if (resource === 'photos' && !id) {
        const rows = db.prepare('SELECT id FROM photos ORDER BY sort_key DESC, id DESC LIMIT ? OFFSET ?')
            .all(limit, offset);
        return json(rows.map(row => ({ id: row.id, url: '/media/' + row.id })));
    }
    return problem(404, 'Not found');
}

function imageType(bytes) {
    if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
    if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
    if (/^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6))) return 'image/gif';
    if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    if (/^ftypavi[fs]$/.test(bytes.toString('ascii', 4, 12))) return 'image/avif';
    return null;
}

function parsePost(body) {
    if (typeof body?.title !== 'string' || typeof body.body !== 'string') return null;
    const title = body.title.trim();
    const text = body.body.trim();
    if (!title || !text || title.length > 1000 || text.length > 100000) return null;
    const translations = {};
    for (const lang of ['de', 'en']) {
        const name = body.translations?.[lang]?.title ?? '';
        const value = body.translations?.[lang]?.body ?? '';
        if (typeof name !== 'string' || typeof value !== 'string' || name.length > 1000 || value.length > 100000
            || Boolean(name.trim()) !== Boolean(value.trim())) return null;
        if (name.trim()) translations[lang] = { title: name.trim(), body: value.trim() };
    }
    return { title, text, translations: JSON.stringify(translations), clearCover: body.clearCover === true };
}

function removeImage(db, id) {
    if (!id) return [];
    const row = db.prepare(`DELETE FROM images WHERE id = ?
        AND NOT EXISTS (SELECT 1 FROM posts WHERE cover = ?)
        AND NOT EXISTS (SELECT 1 FROM photos WHERE id = ?) RETURNING id, legacy`).get(id, id, id);
    return row && !row.legacy ? [row.id] : [];
}

function changeContent(db, { method, resource, id, post, upload, now }) {
    if (method === 'DELETE' && id) {
        const row = resource === 'posts'
            ? db.prepare('DELETE FROM posts WHERE id = ? RETURNING cover AS image').get(id)
            : db.prepare('DELETE FROM photos WHERE id = ? RETURNING id AS image').get(id);
        return { response: json({}), changed: Boolean(row), removed: removeImage(db, row?.image) };
    }
    if (resource === 'photos') {
        db.prepare('INSERT INTO images VALUES (?, ?, 0)').run(upload.id, upload.mime);
        db.prepare('INSERT INTO photos VALUES (?, ?)').run(upload.id, String(now));
        return { response: json({ id: upload.id }, 201), changed: true };
    }
    const existing = id ? db.prepare('SELECT cover FROM posts WHERE id = ?').get(id) : null;
    if (id && !existing) return { response: problem(404, 'Not found') };
    if (upload) db.prepare('INSERT INTO images VALUES (?, ?, 0)').run(upload.id, upload.mime);
    const cover = upload?.id ?? (post.clearCover ? null : existing?.cover ?? null);
    const postId = id || randomBytes(12).toString('hex');
    const values = [post.title, post.text, cover, post.translations];
    if (existing) db.prepare('UPDATE posts SET title=?, body=?, cover=?, translations=? WHERE id=?').run(...values, postId);
    else db.prepare('INSERT INTO posts (title, body, cover, translations, id, published_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(...values, postId, new Date(now).toISOString());
    return { response: json({ id: postId }), changed: true, removed: removeImage(db, existing?.cover) };
}

async function parseJson(request) {
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') throw new SyntaxError();
    const text = await request.text();
    if (text.length > 5_800_000) throw new SyntaxError();
    return JSON.parse(text);
}

export async function handle(request, context, store, media) {
    const url = new URL(request.url);
    const method = request.method === 'HEAD' ? 'GET' : request.method;
    const rawPath = url.pathname;
    const path = rawPath === '/.netlify/functions/church' ? '' : rawPath;
    const [, prefix, group, item, last, ...extra] = path.split('/');
    const admin = prefix === 'api' && group === 'admin';
    const resource = admin ? item : group;
    const id = decodeURIComponent((admin ? last : item) ?? '');
    const now = Date.now();
    const seconds = Math.floor(now / 1000);
    const token = sessionHash(request);

    if (method !== 'GET' && ['cross-site', 'same-site'].includes(request.headers.get('Sec-Fetch-Site'))) {
        return problem(403, 'Forbidden');
    }
    if (path === '/dashboard.html' && method === 'GET') {
        const { response } = await useDatabase(store, async db => ({
            response: authorized(db, token, seconds)
                ? new Response(await readFile(join(ROOT, 'dashboard.html')), {
                    headers: { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' }
                })
                : new Response(null, { status: 303, headers: { ...privateHeaders, Location: '/login.html' } })
        }));
        return response;
    }
    if (extra.length || (!admin && last) || !['api', 'media'].includes(prefix)) return problem(404, 'Not found');
    if (prefix === 'media' && method === 'GET' && group && !item) {
        let image;
        const { response } = await useDatabase(store, db => {
            image = db.prepare('SELECT * FROM images WHERE id = ?').get(group);
            return { response: image ? null : problem(404, 'Not found') };
        });
        if (response) return response;
        const bytes = image.legacy
            ? await readFile(join(ROOT, 'netlify/seed/legacy.jpg'))
            : await media.get(image.id, { type: 'stream', consistency: 'strong' });
        return bytes ? new Response(bytes, { headers: { ...privateHeaders, 'Content-Type': image.mime } })
            : problem(404, 'Not found');
    }
    if (prefix !== 'api') return problem(404, 'Not found');
    if (path === '/api/login' && method === 'POST') {
        const body = await parseJson(request);
        const { response } = await useDatabase(store, db => login(db, body, hash(context.ip ?? 'unknown'), token, seconds, context.deploy?.context === 'production'));
        response.headers.set('X-Church-Login-Version', 'recovery-diagnostics');
        return response;
    }
    if (method === 'GET' || (admin && resource === 'logout' && method === 'POST' && !id)) {
        const { response } = await useDatabase(store, db => {
            if (admin && !authorized(db, token, seconds)) return { response: problem(401, 'Sign in required') };
            if (method === 'GET' && admin && resource === 'session' && !id) return { response: json({}) };
            if (method === 'POST') {
                db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
                return { response: json({}, 200, cookie('', 0)), changed: true };
            }
            return { response: readContent(db, resource, id, url.searchParams, admin) };
        });
        return response;
    }
    if (!admin) return problem(405, 'Method not allowed');

    const addPhoto = resource === 'photos' && method === 'POST' && !id;
    const savePost = resource === 'posts' && ((method === 'POST' && !id) || (method === 'PUT' && id));
    const remove = ['posts', 'photos'].includes(resource) && method === 'DELETE' && id;
    if (!addPhoto && !savePost && !remove) return problem(404, 'Not found');

    const access = await useDatabase(store, db => ({
        response: authorized(db, token, seconds) ? null : problem(401, 'Sign in required')
    }));
    if (access.response) return access.response;

    let post, bytes, upload;
    if (savePost) {
        const body = await parseJson(request);
        post = parsePost(body);
        if (!post) return problem(400, 'Invalid post');
        if (body.cover != null) {
            if (typeof body.cover !== 'string') return problem(400, 'Invalid image');
            bytes = Buffer.from(body.cover, 'base64');
        }
    }
    if (addPhoto) {
        if (request.headers.get('Content-Type') !== 'application/octet-stream') return problem(400, 'Invalid image');
        bytes = Buffer.from(await request.arrayBuffer());
    }
    if (bytes) {
        const mime = imageType(bytes);
        if (!mime || bytes.length > MAX_IMAGE) return problem(400, 'Invalid image');
        upload = { id: randomBytes(16).toString('hex'), mime };
        await media.set(upload.id, bytes);
    }
    const result = await useDatabase(store, db => {
        if (!authorized(db, token, Math.floor(Date.now() / 1000))) return { response: problem(401, 'Sign in required') };
        return changeContent(db, { method, resource, id, post, upload, now });
    });
    const unused = result.response.ok || !upload ? result.removed : [upload.id];
    await Promise.allSettled(unused.map(key => media.delete(key)));
    return result.response;
}

export default async function church(request, context) {
    try {
        const name = context.deploy?.context === 'production' ? 'production' : 'preview-' + (context.deploy?.id ?? 'local');
        const options = { region: 'eu-central-1', consistency: 'strong' };
        const response = await handle(request, context, getStore({ name: 'church-db-' + name, ...options }),
            getStore({ name: 'church-media-' + name, ...options }));
        return request.method === 'HEAD' ? new Response(null, { status: response.status, headers: response.headers }) : response;
    } catch (error) {
        if (error instanceof SyntaxError || error instanceof URIError) return problem(400, 'Invalid request');
        console.error('Church request failed', error);
        return problem(503, 'Service temporarily unavailable');
    }
}
