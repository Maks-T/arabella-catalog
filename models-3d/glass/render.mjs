// Картинки стёкол без фона: public/glass/<id>.webp.
// Нужны Chrome и пакеты puppeteer-core и sharp: node models-3d/glass/render.mjs
import { createReadStream } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const root = path.join(import.meta.dirname, '..', '..');
const out = path.join(root, 'public', 'glass');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };

const server = createServer((request, response) => {
  const file = path.join(root, path.normalize(request.url));
  response.setHeader('Content-Type', MIME[path.extname(file)] ?? 'application/octet-stream');
  createReadStream(file)
    .on('error', () => response.writeHead(404).end())
    .pipe(response);
}).listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage();
page.on('pageerror', (error) => console.error(error));
await page.goto(`http://127.0.0.1:${server.address().port}/models-3d/glass/render.html`);
await page.waitForFunction('window.renderGlass');

await mkdir(out, { recursive: true });
const looks = JSON.parse(await readFile(path.join(import.meta.dirname, 'looks.json'), 'utf8'));
for (const [id, look] of Object.entries(looks)) {
  const url = await page.evaluate((options) => window.renderGlass(options), look);
  await sharp(Buffer.from(url.split(',')[1], 'base64'))
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 })
    .resize({ height: 720 })
    .webp({ quality: 88 })
    .toFile(path.join(out, `${id}.webp`));
}
await browser.close();
server.close();
