import type { Borders, Row, Workbook, Worksheet } from 'exceljs';

import type { Sprite } from '@/shared/api';
import { capitalize } from '@/shared/lib/format';
import { NOTE_ACTION } from '@/shared/lib/note';
import { cropSprite, type RasterImage } from '@/shared/lib/sprite-image';

import { CUTOUTS_HINT, CUTOUTS_TITLE, type SpecificationDocument, TITLE } from './document';

interface Column {
  title: string;
  width: number;
}

interface Box {
  width: number;
  height: number;
}

const GROUP_TITLES: Record<string, string> = {
  shower_kit: 'Комплект',
  shower_open_system: 'Петли и раздвижка',
  shower_clamp: 'Крепёж',
  shower_handle: 'Ручки',
  shower_crossbar: 'Штанги',
  shower_profile: 'Профили',
  shower_doorstep: 'Пороги',
  shower_sealant: 'Уплотнители',
};

const PART_COLUMNS: Column[] = [
  { title: '№', width: 14 },
  { title: 'Фото', width: 14 },
  { title: 'Артикул', width: 22 },
  { title: 'Название', width: 44 },
  { title: 'Группа', width: 20 },
  { title: 'Покрытие', width: 26 },
  { title: 'Узел', width: 34 },
  { title: 'Кол-во', width: 9 },
  { title: 'Страница PDF', width: 11 },
  { title: 'Примечание', width: 32 },
];

const CUTOUT_COLUMNS: Column[] = [
  { title: '№', width: 14 },
  { title: 'Артикул', width: 22 },
  { title: 'Название', width: 36 },
  { title: 'Деталей, шт.', width: 11 },
  { title: 'Вырез и отверстия', width: 38 },
  { title: 'Чертёж из каталога', width: 56 },
  { title: 'Примечание', width: 30 },
];

const NOTE_COLUMNS: Column[] = [
  { title: 'Что сделать', width: 16 },
  { title: '', width: 4 },
  { title: 'Замечание', width: 110 },
];

const line = { style: 'thin', color: { argb: 'FFD5D9E0' } } as const;
const BORDER: Partial<Borders> = { top: line, bottom: line, left: line, right: line };

/** Лист с названием, данными проекта и закреплённой шапкой таблицы */
function addSheet(
  book: Workbook,
  { name, title, columns }: { name: string; title: string; columns: Column[] },
  head: SpecificationDocument['head']
) {
  const sheet = book.addWorksheet(name, {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });
  sheet.columns = columns.map(({ width }) => ({ width }));
  sheet.addRow([title]).font = { bold: true, size: 15 };
  for (const [label, value] of head) {
    sheet.addRow([label, '', value]).getCell(1).font = { color: { argb: 'FF5B6472' } };
  }
  sheet.addRow([]);

  const header = sheet.addRow(columns.map((column) => column.title));
  header.height = 34;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2B5FC8' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
  });
  sheet.views = [{ state: 'frozen', ySplit: header.number }];
  return sheet;
}

const formatRow = (row: Row) =>
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.border = BORDER;
    cell.alignment = { vertical: 'middle', wrapText: true };
  });

function fitInto(image: RasterImage, box: Box): Box {
  const scale = Math.min(box.width / image.width, box.height / image.height);
  return { width: Math.round(image.width * scale), height: Math.round(image.height * scale) };
}

/** Отступ картинки от края ячейки, в долях ячейки */
const INSET = 0.06;

async function addPicture(
  book: Workbook,
  sheet: Worksheet,
  sprite: Sprite | null | undefined,
  { row, column, box }: { row: number; column: number; box: Box }
) {
  if (!sprite) return;
  const image = await cropSprite(sprite, 900);
  sheet.addImage(book.addImage({ base64: image.url, extension: 'png' }), {
    tl: { col: column + INSET, row: row - 1 + INSET },
    ext: fitInto(image, box),
    editAs: 'oneCell',
  });
}

async function addPartsSheet(book: Workbook, doc: SpecificationDocument) {
  const sheet = addSheet(
    book,
    { name: 'Спецификация', title: TITLE, columns: PART_COLUMNS },
    doc.head
  );
  for (const [index, item] of doc.lines.entries()) {
    const part = doc.catalog.byId[item.id];
    const row = sheet.addRow([
      index + 1,
      '',
      item.sku,
      item.name,
      GROUP_TITLES[part.group ?? ''] ?? part.section,
      doc.finishTitle(item.code),
      item.at ?? '',
      item.qty,
      part.pdf_page,
      item.note ?? '',
    ]);
    row.height = 56;
    row.getCell(3).font = { bold: true };
    formatRow(row);
    const box = { width: 88, height: 64 };
    await addPicture(book, sheet, part.th, { row: row.number, column: 1, box });
  }

  const last = sheet.rowCount;
  const formula = `SUM(H${last - doc.lines.length + 1}:H${last})`;
  const result = doc.lines.reduce((sum, { qty }) => sum + qty, 0);
  sheet.addRow(['', '', '', 'Всего, шт.', '', '', '', { formula, result }]).font = { bold: true };
}

async function addCutoutsSheet(book: Workbook, doc: SpecificationDocument) {
  const sheet = addSheet(
    book,
    { name: 'Вырезы в стекле', title: CUTOUTS_TITLE, columns: CUTOUT_COLUMNS },
    doc.head
  );
  for (const [index, cutout] of doc.cutouts.entries()) {
    const { part, line: item, text, drawing } = cutout;
    const row = sheet.addRow([
      index + 1,
      part.sku,
      part.name,
      item.qty,
      capitalize(text),
      '',
      item.note ?? '',
    ]);
    row.height = 170;
    row.getCell(2).font = { bold: true };
    formatRow(row);
    const box = { width: 380, height: 215 };
    await addPicture(book, sheet, drawing, { row: row.number, column: 5, box });
  }
  sheet.addRow([]);
  sheet.addRow([CUTOUTS_HINT]);
}

function addNotesSheet(book: Workbook, doc: SpecificationDocument) {
  const sheet = addSheet(
    book,
    { name: 'Проверка', title: 'Проверка набора', columns: NOTE_COLUMNS },
    doc.head
  );
  for (const { level, text } of doc.notes) {
    formatRow(sheet.addRow([NOTE_ACTION[level], '', text]));
  }
}

/** Спецификация в Excel. Библиотека загружается только при выгрузке */
export async function createExcel(doc: SpecificationDocument): Promise<BlobPart> {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  await addPartsSheet(book, doc);
  if (doc.cutouts.length) await addCutoutsSheet(book, doc);
  if (doc.notes.length) addNotesSheet(book, doc);
  return book.xlsx.writeBuffer();
}
