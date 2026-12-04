import { cp, mkdir, rm } from 'node:fs/promises';

const output = new URL('../dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const name of [
    'assets', 'de', 'ru', 'index.html', 'posts.html', 'post.html', 'gallery.html',
    'login.html', 'impressum.html', 'datenschutz.html', 'sitemap.xml', 'robots.txt'
]) {
    await cp(new URL('../' + name, import.meta.url), new URL(name, output), { recursive: true });
}
