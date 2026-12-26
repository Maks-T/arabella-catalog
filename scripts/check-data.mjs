// Проверяет связи в данных каталога: картинки, артикулы, узлы типов и 3D-модели.
import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const data = path.join(import.meta.dirname, '..', 'public');
const readJson = async (name) => JSON.parse(await readFile(path.join(data, name), 'utf8'));

const errors = [];
const check = (condition, message) => {
  if (!condition) errors.push(message);
};

function checkItems(items, sheets) {
  const ids = new Set();
  for (const { id, th, im, ex } of items) {
    check(!ids.has(id), `повтор id: ${id}`);
    ids.add(id);
    for (const sprite of [th, ...Object.values(im), ...ex.map(([, picture]) => picture)]) {
      check(!sprite || sheets.has(sprite[0]), `${id}: нет файла img/${sprite?.[0]}.webp`);
    }
  }
  return ids;
}

function checkTypes(types, ids, sheets) {
  for (const { id, sp, slots } of types) {
    check(sheets.has(`n${id}`), `тип ${id}: нет схемы img/n${id}.webp`);
    check(sheets.has(sp[0]), `тип ${id}: нет файла img/${sp[0]}.webp`);
    for (const { slot, points, items } of slots) {
      check(points?.length, `тип ${id}, ${slot}: нет точек на схеме`);
      for (const item of items) check(ids.has(item), `тип ${id}, ${slot}: нет товара ${item}`);
    }
  }
}

const PICTURE_SUFFIX = { a: '', f: '-f', s: '-s' };

function checkModels(models, { ids, packs, profiles, sheets }) {
  for (const [id, { k, file, pic = '', profile, th, ph }] of Object.entries(models)) {
    const name = `3D-модель ${id}`;
    check(ids.has(id), `${name}: нет такого товара`);
    for (const sprite of [th, ph]) {
      check(!sprite || sheets.has(sprite[0]), `${name}: нет файла img/${sprite?.[0]}.webp`);
    }
    check(packs[`k${k}.json`]?.[file], `${name}: нет модели в m3d/k${k}.json`);
    for (const kind of pic) {
      const picture = id + PICTURE_SUFFIX[kind];
      check(packs[`p${k}.json`]?.[picture], `${name}: нет картинки ${picture} в m3d/p${k}.json`);
    }
    check(!profile || profiles[file], `${name}: нет разреза в m3d/profiles.json`);
  }
}

async function checkFixtures(fixtures, finishes) {
  const ids = new Set();
  const files = fixtures.flatMap(({ id, finishes: colors }) => {
    check(!ids.has(id), `сантехника, повтор id: ${id}`);
    ids.add(id);
    for (const color of colors) check(finishes[color], `${id}: неизвестный цвет ${color}`);
    const pictures = colors.length ? colors.map((color) => `${id}-${color}`) : [id];
    return [`models/${id}.glb`, ...pictures.map((name) => `img/${name}.webp`)];
  });
  await Promise.all(
    files.map((file) =>
      access(path.join(data, 'sanitary', file)).catch(() =>
        check(false, `нет файла sanitary/${file}`)
      )
    )
  );
}

const items = await readJson('items.json');
const ui = await readJson('ui.json');
const models = await readJson('m3d/models.json');
const sheets = new Set(
  (await readdir(path.join(data, 'img'))).map((file) => path.parse(file).name)
);
const packs = {};
for (const name of await readdir(path.join(data, 'm3d'))) {
  if (/^[kp]\d+\.json$/.test(name)) packs[name] = await readJson(`m3d/${name}`);
}

const ids = checkItems(items, sheets);
checkTypes(ui.types, ids, sheets);
const fixtures = await readJson('sanitary/fixtures.json');
await checkFixtures(fixtures, ui.FL);
const profiles = await readJson('m3d/profiles.json');
checkModels(models, { ids, packs, profiles, sheets });

if (errors.length) {
  console.error(`Ошибок в данных: ${errors.length}\n${errors.slice(0, 20).join('\n')}`);
  process.exit(1);
}
const counts = [
  `${items.length} артикулов`,
  `${ui.types.length} типов душевых`,
  `${Object.keys(models).length} 3D-моделей`,
  `${fixtures.length} позиций сантехники`,
];
console.log(`Данные в порядке: ${counts.join(', ')}`);
