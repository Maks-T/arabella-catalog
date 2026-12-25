// Архив по детали для ИИ, который строит 3D-модели: фото, чертежи, размеры, задание.
import { makeZip } from './zip.js';

const enc = new TextEncoder();
const json = (o) => enc.encode(JSON.stringify(o, null, 2));
const once = (make) => { const m = new Map(); return (k) => { if (!m.has(k)) { const p = make(k); m.set(k, p); p.catch(() => m.delete(k)); } return m.get(k); }; };
const load = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r; });
const sheet = once((n) => load(`img/${n}.webp`).then((r) => r.blob()).then(createImageBitmap));
const vec = once((n) => load(`vec/${n}.json`).then((r) => r.json()));
const dims = once(() => load('m3d/dims.json').then((r) => r.json()));

async function png(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; paint(g);
  const b = await new Promise((r, no) => c.toBlob((x) => (x ? r(x) : no(new Error('png'))), 'image/png'));
  return new Uint8Array(await b.arrayBuffer());
}
// Фото: квадрат на белом фоне, пиксели из PDF без увеличения
async function photo([n, x, y, w, h]) {
  const img = await sheet(n), side = Math.round(Math.max(w, h) * 1.12);
  return png(side, side, (g) => g.drawImage(img, x, y, w, h, Math.round((side - w) / 2), Math.round((side - h) / 2), w, h));
}
// Чертёж: исходный вектор и крупный PNG. Если вектора нет, остаётся картинка
async function drawing(name, s) {
  const [n, x, y, w, h] = s, svg = (await vec(n).catch(() => ({})))[`${x}_${y}`];
  if (!svg) { const img = await sheet(n); return [[`${name}.png`, await png(w, h, (g) => g.drawImage(img, x, y, w, h, 0, 0, w, h))]]; }
  const k = 2400 / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k);
  const url = URL.createObjectURL(new Blob([svg.replace(/(<svg[^>]*?) width="[^"]*" height="[^"]*"/, `$1 width="${W}" height="${H}"`)], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    return [[`${name}.svg`, enc.encode(svg)], [`${name}.png`, await png(W, H, (g) => g.drawImage(img, 0, 0, W, H))]];
  } finally { URL.revokeObjectURL(url); }
}
async function pictures(q, dir = '') {
  const out = [];
  if (q.im.photo) out.push([`${dir}photo/1.png`, await photo(q.im.photo)]);
  for (const [i, [, s]] of (q.ex || []).entries()) if (s) out.push([`${dir}photo/${i + 2}.png`, await photo(s)]);
  for (const k of ['drawing', 'cutout', 'profiles']) if (q.im[k]) out.push(...await drawing(`${dir}drawings/${k}`, q.im[k]));
  return out;
}

// Что должно быть в модели, по виду детали. [по-русски, кратко по-английски]
const long = (q) => q.group === 'shower_sealant' || (q.group === 'shower_profile' && ['profile', 'joint', 'door_stop', 'corner'].includes(q.type)) || q.type === 'doorstep' || q.type === 'crossbar';
const NOUN = { shower_open_system: 'hardware for a sliding glass shower door', shower_clamp: 'glass clamp bracket', shower_handle: 'glass door handle or knob', shower_crossbar: 'support bar fitting', shower_sealant: 'transparent PVC glass seal strip', shower_profile: 'aluminium glass profile', shower_doorstep: 'shower threshold', shower_kit: 'shower hardware set' };
const isHinge = (q) => q.group === 'shower_open_system' && q.type === 'hinge';
function rules(q) {
  if (isHinge(q)) return ['Два узла: `door` (часть на двери) и `wall` (неподвижная часть). Начало координат узла `door` лежит на оси вращения, ось вертикальная, Y.',
    'Дверь должна сгибаться и разгибаться поворотом узла `door` на рабочий угол. Детали при этом не пересекаются.', 'Если ось не указана на чертеже, выбери место сам и напиши, какое.'];
  if (long(q)) return ['Деталь погонная: форма задаётся разрезом, меняется только длина.', 'Сделай отрезок 100 мм вдоль оси Y с прямыми торцами. Вытягивание равномерное, без скруглений на концах.', 'Отдельно дай контур разреза в мм: JSON с точками или DXF.'];
  if (q.group === 'shower_kit') return ['Каждая деталь набора отдельным узлом, имя узла совпадает с артикулом.'];
  if (q.group === 'shower_clamp' || q.group === 'shower_handle') return ['Если деталь стоит с двух сторон стекла, раздели её на узлы `front` и `back`. Между ними зазор под стекло 8 мм.'];
  return [];
}
const nums = (d) => Object.entries({ horizontal: 'по горизонтали', vertical: 'по вертикали', diameter: 'диаметры', radius: 'радиусы' }).filter(([k]) => d?.[k]?.length).map(([k, t]) => `${t}: ${d[k].join(', ')}`).join('; ');
const list = (a) => a.map((x) => `- ${x}`).join('\n');
const part = (t, body) => (body ? `\n## ${t}\n${body}\n` : '');

function task(q, d, spec, files, sub) {
  const facts = [q.material && `Материал: ${q.material}`, q.glass_mm && `Стекло: ${[...new Set(q.glass_mm)].join('–')} мм`, q.angle && `Угол: ${q.angle}°`, q.lengths_mm?.length && `Длина в каталоге: ${q.lengths_mm.join(', ')} мм`, q.sizes?.length && `Размеры: ${q.sizes.join(', ')}`, q.rod_size && `Штанга: ${q.rod_size}`, q.gap_mm && `Зазор: ${q.gap_mm} мм`, q.hole_in_glass_mm && `Отверстие в стекле: ${q.hole_in_glass_mm} мм`, q.finishes?.length && `Покрытия: ${q.finishes.join(', ')}`].filter(Boolean);
  const printed = [nums(d?.drawing) && `Чертёж, ${nums(d.drawing)}`, nums(d?.cutout) && `Вырез в стекле, ${nums(d.cutout)}`].filter(Boolean);
  const est = spec ? list(spec.est) : '';
  return `# ${q.sku}. ${q.name}

Построй точную 3D-модель этой детали. Источник: каталог фурнитуры, PDF, стр. ${q.pdf_page}.

## Чему верить
1. ${q.im.drawing ? 'Чертёж из `drawings`: форма, пропорции, размеры.' : 'Чертежа этой детали в каталоге нет. Форма берётся по фото, размеры из раздела «Данные из каталога».'}
2. Фото из \`photo\`: внешний вид, фаски, мелкие детали.
3. Чего нет ни на чертеже, ни на фото, не выдумывай молча. Прими значение и перечисли такие места в ответе.
${part('Данные из каталога', `${list(facts)}${q.description?.length ? `\n\nТекст из каталога: ${q.description.join(' ')}` : ''}`)}${part('Числа, напечатанные на чертежах, мм', printed.length ? `${list(printed)}\n\nЧисла прочитаны из PDF автоматически. К какой линии относится число, смотри на чертеже.` : '')}
## Какой должна быть модель
${list(['Формат GLB, по возможности ещё STEP. В GLB единица равна метру, размеры в этом файле даны в мм.', 'Ось Y вверх. Стекло толщиной 8 мм стоит в плоскости Z = 0, его середина при Z = 0. Само стекло в файл не входит.', ...rules(q), 'Материалы по именам: `metal` для металла (цвет меняется в программе), `rubber` для прокладок, `pvc` для прозрачного пластика.', 'Чистая сетка с верными нормалями, до 200 КБ. Без логотипов, подписей и фона.'])}
${spec ? `${part('Готовый пример', `В папке \`example\` лежит модель, построенная по этому чертежу кодом. Это образец размеров и осей, её можно уточнять.\nВ ней принято без размера на чертеже:\n${est}`)}` : ''}
## Что куда загружать
- Генератор по картинкам (Meshy, Tripo и похожие): только файлы из \`photo\`${spec ? ' или виды из `example/views` в порядке front, left, back, right' : ''}, текст из \`PROMPT_EN.txt\`. Чертежи с размерами туда не загружайте. Точных миллиметров такой сервис не даёт.
- ИИ, который пишет код или строит CAD: весь архив.
${sub.length ? `\n## Детали набора\n${list(sub)}\n` : ''}
## Файлы
${list(files)}
`;
}
function prompt(q) {
  const what = isHinge(q) ? 'shower glass door hinge' : NOUN[q.group] || 'glass hardware part';
  const look = q.group === 'shower_sealant' ? 'Clear flexible PVC, constant cross-section.' : 'Smooth polished metal, crisp machined edges, small chamfers.';
  return `Single product: ${what}. ${look}${long(q) ? ' Straight extruded shape, flat cut ends.' : ''}${isHinge(q) ? ' Door leaf and wall plate are separate solid parts.' : ''} Hard-surface model, accurate proportions as in the photo. No glass panel, no background, no text, no logo.\n`;
}

/** q: товар, by: все товары по id, spec и view: готовая 3D-модель, если она есть */
export async function dataset(q, by, spec, view) {
  const files = await pictures(q), all = await dims(''), sub = [];
  const kit = [...new Map((q.kit?.configurations || []).flatMap((c) => c.components).map((c) => [c.sku || c.name, c])).values()];
  for (const c of kit) {
    const p = by[c.item_id];
    sub.push(`${c.sku ? c.sku + ', ' : ''}${c.name}, ${c.qty} шт.${p ? '' : ' Отдельной карточки в каталоге нет.'}`);
    if (p && p !== q) files.push(...await pictures(p, `parts/${p.id}/`));
  }
  if (spec) {
    const { modelFile, profile } = await import('./viewer3d.js');
    files.push([`example/${spec.file}.glb`, await modelFile(spec.file)]);
    if (spec.profile) files.push(['example/section.json', json(await profile(spec.file))]);
    if (view) files.push(...(await view.snapshots()).map(([n, d]) => [`example/views/${n}`, d]));
  }
  const { sku, name, group, type, mount, angle, glass_mm, material, finishes, lengths_mm, sizes, size_table, rod_size, gap_mm, hole_in_glass_mm, cutout_holes_mm, description, pdf_page } = q;
  files.unshift(['PROMPT_EN.txt', enc.encode(prompt(q))], ['dimensions.json', json({ units: 'mm', sku, name, group, type, mount, angle, glass_mm, material, finishes, lengths_mm, sizes, size_table, rod_size, gap_mm, hole_in_glass_mm, cutout_holes_mm, printed_on_drawings: all[q.id], assumed_in_example: spec?.est, description, pdf_page })]);
  files.unshift(['ZADANIE.md', enc.encode(task(q, all[q.id], spec, files.map((f) => f[0]), sub))]);
  return makeZip(files.map(([n, d]) => [`${q.id}/${n}`, d]));
}
