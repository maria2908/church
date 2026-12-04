import { request, escapeHtml } from './api.js';

const byId = id => document.getElementById(id);
const form = byId('postForm');
const photoForm = byId('photoForm');
const postTable = byId('postsTable');
const gallery = byId('gallery');
const maxImageSize = 4 * 1024 * 1024;

async function adminRequest(url, options) {
    try {
        return await request(url, options);
    } catch (error) {
        if (error.status === 401) location.replace('/login.html');
        throw error;
    }
}

async function action(element, callback) {
    element.disabled = true;
    try {
        await callback();
    } catch (error) {
        alert(error.status === 413 ? 'Файл має бути не більшим за 4 МБ.'
            : error.status === 400 ? 'Перевірте дані або формат зображення.' : 'Не вдалося виконати дію.');
    } finally {
        element.disabled = false;
    }
}

function resetPost() {
    form.reset();
    byId('postId').value = '';
    byId('postMsg').textContent = '';
}

function fillPost(post) {
    resetPost();
    byId('postId').value = post.id;
    byId('title').value = post.title;
    byId('body').value = post.body;
    for (const code of ['de', 'en']) {
        for (const field of ['title', 'body']) {
            byId(field + '-' + code).value = post.translations[code]?.[field] ?? '';
        }
    }
    byId('title').focus();
}

async function loadPosts() {
    postTable.replaceChildren();
    for (let offset = 0;; offset += 200) {
        const posts = await adminRequest(`/api/admin/posts?limit=200&offset=${offset}`);
        for (const post of posts) {
            const row = postTable.insertRow();
            row.insertCell().textContent = post.id;
            row.insertCell().textContent = post.title;
            if (post.cover_url) row.insertCell().innerHTML = `<img src="${escapeHtml(post.cover_url)}" alt="">`;
            else row.insertCell().textContent = '—';
            row.insertCell().textContent = new Date(post.published_at).toLocaleString('uk');
            const actions = row.insertCell();
            const edit = document.createElement('button');
            edit.textContent = 'Редагувати';
            edit.onclick = () => fillPost(post);
            const remove = document.createElement('button');
            remove.textContent = 'Видалити';
            remove.onclick = () => {
                if (confirm('Видалити пост?')) action(remove, async () => {
                    await adminRequest(`/api/admin/posts/${encodeURIComponent(post.id)}`, { method: 'DELETE' });
                    if (byId('postId').value === post.id) resetPost();
                    await loadPosts();
                });
            };
            actions.append(edit, remove);
        }
        if (posts.length < 200) return;
    }
}

async function loadPhotos() {
    gallery.replaceChildren();
    for (let offset = 0;; offset += 200) {
        const photos = await adminRequest(`/api/admin/photos?limit=200&offset=${offset}`);
        for (const photo of photos) {
            const item = document.createElement('div');
            item.className = 'gallery-item';
            const image = new Image();
            image.src = photo.url;
            image.alt = '';
            image.loading = 'lazy';
            const button = document.createElement('button');
            button.textContent = 'Видалити';
            button.onclick = () => {
                if (confirm('Видалити фото?')) action(button, async () => {
                    await adminRequest(`/api/admin/photos/${photo.id}`, { method: 'DELETE' });
                    await loadPhotos();
                });
            };
            item.append(image, button);
            gallery.append(item);
        }
        if (photos.length < 200) return;
    }
}

function checkImageSize(file) {
    if (file.size > maxImageSize) throw Object.assign(new Error('Image exceeds upload limit'), { status: 413 });
}

function readCover(file) {
    if (!file) return Promise.resolve(null);
    checkImageSize(file);
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

form.onsubmit = event => {
    event.preventDefault();
    action(event.submitter, async () => {
        const id = byId('postId').value;
        const translations = {};
        for (const code of ['de', 'en']) {
            translations[code] = { title: byId('title-' + code).value, body: byId('body-' + code).value };
        }
        const body = {
            title: byId('title').value,
            body: byId('body').value,
            translations,
            clearCover: byId('clearCover').checked,
            cover: await readCover(byId('cover').files[0])
        };
        await adminRequest(id ? `/api/admin/posts/${encodeURIComponent(id)}` : '/api/admin/posts', {
            method: id ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        resetPost();
        byId('postMsg').textContent = 'Збережено.';
        await loadPosts();
    });
};

photoForm.onsubmit = event => {
    event.preventDefault();
    action(event.submitter, async () => {
        const file = byId('photo').files[0];
        checkImageSize(file);
        await adminRequest('/api/admin/photos', {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: file
        });
        photoForm.reset();
        byId('photoMsg').textContent = 'Фото завантажено.';
        await loadPhotos();
    });
};

byId('resetBtn').onclick = resetPost;
const logout = byId('logoutBtn');
logout.onclick = () => action(logout, async () => {
    await adminRequest('/api/admin/logout', { method: 'POST' });
    location.replace('/login.html');
});

Promise.all([loadPosts(), loadPhotos()]).catch(() => {
    byId('postMsg').textContent = 'Не вдалося завантажити дані.';
});
