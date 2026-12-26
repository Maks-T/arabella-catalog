// node pictures.mjs: снимает картинки каталога с моделей, по одной на каждый цвет металла. Нужен Chrome.
import fs from 'node:fs'; import path from 'node:path'; import { build } from 'esbuild'; import { chromium } from 'playwright';
const here = import.meta.dirname, site = path.join(here, '../../public/sanitary'), img = path.join(site, 'img');
const list = JSON.parse(fs.readFileSync(path.join(site, 'fixtures.json'), 'utf8')); fs.mkdirSync(img, { recursive: true });
const { outputFiles } = await build({ entryPoints: [path.join(here, 'scene.entry.js')], bundle: true, write: false });
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage(); await page.setContent('<body></body>'); await page.addScriptTag({ content: outputFiles[0].text });
for (const { id, photo, finishes } of list) {
  const glb = fs.readFileSync(path.join(site, 'models', `${id}.glb`)).toString('base64');
  const shots = await page.evaluate((args) => window.shoot(...args), [glb, photo, finishes]);
  shots.forEach((data, i) => fs.writeFileSync(path.join(img, `${id}${finishes[i] ? `-${finishes[i]}` : ''}.webp`), Buffer.from(data, 'base64')));
}
await browser.close();
