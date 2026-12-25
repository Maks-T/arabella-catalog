// Проверяет данные каталога и собирает готовую статику в dist/.
import { cp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const dist = path.join(root, 'dist');
const readJson = async (name) => JSON.parse(await readFile(path.join(site, name), 'utf8'));

const items = await readJson('items.json');
const ui = await readJson('ui.json');
const sheets = new Set((await readdir(path.join(site, 'img'))).map((f) => path.parse(f).name));
const errors = [];

const ids = new Set();
for (const item of items) {
  if (ids.has(item.id)) errors.push(`повтор id: ${item.id}`);
  ids.add(item.id);
  const sprites = [item.th, ...Object.values(item.im), ...item.ex.map(([, sprite]) => sprite)];
  for (const sprite of sprites) {
    if (sprite && !sheets.has(sprite[0])) errors.push(`${item.id}: нет файла img/${sprite[0]}.webp`);
  }
}
for (const type of ui.types) {
  if (!sheets.has(`n${type.id}`)) errors.push(`тип ${type.id}: нет схемы img/n${type.id}.webp`);
  if (!sheets.has(type.sp[0])) errors.push(`тип ${type.id}: нет файла img/${type.sp[0]}.webp`);
  for (const slot of type.slots) {
    if (!slot.points?.length) errors.push(`тип ${type.id}, ${slot.slot}: нет точек на схеме`);
    for (const id of slot.items) {
      if (!ids.has(id)) errors.push(`тип ${type.id}, ${slot.slot}: нет товара ${id}`);
    }
  }
}
const models = await readJson('m3d/models.json');
const profiles = await readJson('m3d/profiles.json');
const files = new Set(await readdir(path.join(site, 'm3d')));
const packs = {};
for (const name of files) if (/^[kp]\d+\.json$/.test(name)) packs[name] = await readJson(`m3d/${name}`);
for (const [id, model] of Object.entries(models)) {
  if (!ids.has(id)) errors.push(`3D-модель ${id}: нет такого товара`);
  if (!packs[`k${model.k}.json`]?.[model.file]) errors.push(`3D-модель ${id}: нет модели в m3d/k${model.k}.json`);
  for (const kind of model.pic ?? '') {
    const pic = id + { a: '', r: '-r', s: '-s' }[kind];
    if (!packs[`p${model.k}.json`]?.[pic]) errors.push(`3D-модель ${id}: нет картинки ${pic} в m3d/p${model.k}.json`);
  }
  if (model.profile && !profiles[model.file]) errors.push(`3D-модель ${id}: нет разреза в m3d/profiles.json`);
}
if (errors.length) {
  console.error(`Сборка остановлена, ошибок: ${errors.length}\n${errors.slice(0, 20).join('\n')}`);
  process.exit(1);
}

await rm(dist, { recursive: true, force: true });
await cp(site, dist, { recursive: true });
// GitHub Pages отдаёт файлы как есть, без Jekyll.
await writeFile(path.join(dist, '.nojekyll'), '');
// По этому файлу deploy.sh узнаёт свою ветку и не перезаписывает чужую.
await writeFile(
  path.join(dist, 'catalog-build.json'),
  `${JSON.stringify({ app: 'arabella-catalog', items: items.length, types: ui.types.length }, null, 2)}\n`,
);
console.log(`Готово: ${items.length} артикулов, ${ui.types.length} типов душевых, ${Object.keys(models).length} 3D-моделей, папка dist/`);
