import type { Content, CustomTableLayout, TableCell } from 'pdfmake/interfaces';

import type { Cutout } from '@/entities/specification';
import { capitalize } from '@/shared/lib/format';
import { NOTE_ACTION, type Note } from '@/shared/lib/note';
import { cropSprite } from '@/shared/lib/sprite-image';

import { CUTOUTS_HINT, CUTOUTS_TITLE, type SpecificationDocument, TITLE } from './document';

const LINK = '#2453b2';
const MUTED = '#5b6472';
const COLUMNS = ['№', 'Фото', 'Артикул', 'Название и узел', 'Покрытие', 'Кол-во', 'Примечание'];
const WIDTHS = [18, 56, 110, '*', 120, 40, 120];

const TABLE_LAYOUT: CustomTableLayout = {
  hLineWidth: () => 0.5,
  vLineWidth: () => 0,
  hLineColor: () => '#d5d9e0',
  paddingTop: () => 5,
  paddingBottom: () => 5,
};

const headerRow = COLUMNS.map((text): TableCell => ({
  text,
  bold: true,
  color: '#fff',
  fillColor: '#2b5fc8',
}));

async function partsTable(doc: SpecificationDocument): Promise<Content> {
  const body: TableCell[][] = [headerRow];
  for (const [index, line] of doc.lines.entries()) {
    const { th } = doc.catalog.byId[line.id];
    const photo = th && (await cropSprite(th, 300));
    const place: Content[] = line.at ? [{ text: line.at, color: MUTED, fontSize: 8 }] : [];
    body.push([
      index + 1,
      photo ? { image: photo.url, fit: [52, 40] } : '',
      { text: line.sku, bold: true },
      { stack: [line.name, ...place] },
      doc.finishTitle(line.code),
      { text: String(line.qty), bold: true },
      line.note ?? '',
    ]);
  }
  return {
    layout: TABLE_LAYOUT,
    table: { headerRows: 1, dontBreakRows: true, widths: WIDTHS, body },
  };
}

async function cutoutCard({ line, part, drawing, text }: Cutout): Promise<Content> {
  const image: Content[] = drawing
    ? [{ image: (await cropSprite(drawing, 1100)).url, fit: [350, 190] }]
    : [];
  const note: Content[] = line.note
    ? [{ text: `Примечание: ${line.note}`, fontSize: 9, margin: [0, 4, 0, 0] }]
    : [];
  return {
    unbreakable: true,
    stack: [
      {
        text: [{ text: part.sku, bold: true, color: LINK }, `  × ${line.qty} шт.`],
        margin: [0, 0, 0, 2],
      },
      { text: capitalize(text), fontSize: 9, color: MUTED, margin: [0, 0, 0, 6] },
      ...image,
      ...note,
    ],
    margin: [0, 0, 0, 16],
  };
}

/** Чертежи вырезов с новой страницы, по два в ряд */
async function cutoutsSection(cutouts: Cutout[]): Promise<Content[]> {
  if (!cutouts.length) return [];
  const cards: Content[] = [];
  for (const cutout of cutouts) cards.push(await cutoutCard(cutout));
  const rows: Content[] = [];
  for (let i = 0; i < cards.length; i += 2) {
    rows.push({ unbreakable: true, columns: [cards[i], cards[i + 1] ?? ''], columnGap: 24 });
  }
  return [
    {
      text: CUTOUTS_TITLE,
      fontSize: 18,
      bold: true,
      pageBreak: 'before',
      margin: [0, 0, 0, 4],
    },
    { text: CUTOUTS_HINT, color: MUTED, margin: [0, 0, 0, 14] },
    ...rows,
  ];
}

const notesSection = (notes: Note[]): Content[] =>
  notes.length
    ? [
        {
          unbreakable: true,
          stack: [
            { text: 'Проверка набора', fontSize: 13, bold: true, margin: [0, 16, 0, 6] },
            { ul: notes.map(({ level, text }) => `${NOTE_ACTION[level]}: ${text}`) },
          ],
        },
      ]
    : [];

/** Спецификация в PDF. Библиотека и шрифты загружаются только при выгрузке */
export async function createPdf(doc: SpecificationDocument): Promise<BlobPart> {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
  ]);
  const head: TableCell[][] = doc.head.map(([label, value]) => [
    { text: label, color: MUTED },
    value,
  ]);
  const content: Content[] = [
    { text: TITLE, fontSize: 18, bold: true, margin: [0, 0, 0, 8] },
    {
      layout: 'noBorders',
      table: { widths: [90, '*'], body: head },
      margin: [0, 0, 0, 12],
    },
    await partsTable(doc),
    ...notesSection(doc.notes),
    ...(await cutoutsSection(doc.cutouts)),
  ];
  const pdf = pdfMake.createPdf(
    {
      pageSize: 'A4',
      pageOrientation: 'landscape',
      pageMargins: [36, 36, 36, 40],
      info: { title: TITLE },
      defaultStyle: { fontSize: 10 },
      footer: (page, total) => ({
        text: `${page} из ${total}`,
        alignment: 'right',
        margin: [0, 12, 36, 0],
        color: MUTED,
        fontSize: 9,
      }),
      content,
    },
    undefined,
    undefined,
    fonts
  );
  return new Promise((resolve) => {
    pdf.getBlob(resolve);
  });
}
