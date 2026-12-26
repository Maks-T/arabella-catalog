import type { Part, PartModel } from '@/entities/catalog';
import type { DimensionKind, PrintedDimensions } from '@/shared/api';

import { modelRules } from './model-rules';

type Printed = PrintedDimensions[string] | undefined;

const DIMENSION_TITLES: Partial<Record<DimensionKind, string>> = {
  horizontal: 'по горизонтали',
  vertical: 'по вертикали',
  diameter: 'диаметры',
  radius: 'радиусы',
};

const bullets = (items: string[]) => items.map((item) => `- ${item}`).join('\n');

const section = (title: string, body: string) => (body ? `\n## ${title}\n${body}\n` : '');

const printedText = (dimensions: NonNullable<Printed>['drawing']) =>
  (Object.entries(DIMENSION_TITLES) as [DimensionKind, string][])
    .filter(([kind]) => dimensions?.[kind]?.length)
    .map(([kind, title]) => `${title}: ${dimensions![kind]!.join(', ')}`)
    .join('; ');

const catalogFacts = (part: Part) =>
  [
    part.material && `Материал: ${part.material}`,
    part.glass_mm && `Стекло: ${[...new Set(part.glass_mm)].join('–')} мм`,
    part.angle && `Угол: ${part.angle}°`,
    part.lengths_mm?.length && `Длина в каталоге: ${part.lengths_mm.join(', ')} мм`,
    part.sizes?.length && `Размеры: ${part.sizes.join(', ')}`,
    part.rod_size && `Штанга: ${part.rod_size}`,
    part.gap_mm && `Зазор: ${part.gap_mm} мм`,
    part.hole_in_glass_mm && `Отверстие в стекле: ${part.hole_in_glass_mm} мм`,
    part.finishes?.length && `Покрытия: ${part.finishes.join(', ')}`,
  ].filter((fact): fact is string => !!fact);

function factsSection(part: Part) {
  const text = part.description?.length
    ? `\n\nТекст из каталога: ${part.description.join(' ')}`
    : '';
  return section('Данные из каталога', bullets(catalogFacts(part)) + text);
}

function printedSection(printed: Printed) {
  const drawing = printedText(printed?.drawing);
  const cutout = printedText(printed?.cutout);
  const lines = [drawing && `Чертёж, ${drawing}`, cutout && `Вырез в стекле, ${cutout}`].filter(
    (line): line is string => !!line
  );
  if (!lines.length) return '';
  return section(
    'Числа, напечатанные на чертежах, мм',
    `${bullets(lines)}\n\nЧисла прочитаны из PDF автоматически. К какой линии относится число, смотри на чертеже.`
  );
}

const exampleSection = (model?: PartModel) =>
  model
    ? section(
        'Готовый пример',
        `В папке \`example\` лежит модель, построенная по этому чертежу кодом. Это образец размеров и осей, её можно уточнять.\nВ ней принято без размера на чертеже:\n${bullets(model.est)}`
      )
    : '';

interface TaskInput {
  part: Part;
  printed: Printed;
  model?: PartModel;
  /** Имена файлов архива */
  files: string[];
  /** Состав набора */
  components: string[];
}

/** Задание для ИИ, который строит 3D-модель */
export function modelTask({ part, printed, model, files, components }: TaskInput) {
  const mainSource = part.im.drawing
    ? 'Чертёж из `drawings`: форма, пропорции, размеры.'
    : 'Чертежа этой детали в каталоге нет. Форма берётся по фото, размеры из раздела «Данные из каталога».';
  const requirements = [
    'Формат GLB, по возможности ещё STEP. В GLB единица равна метру, размеры в этом файле даны в мм.',
    'Ось Y вверх. Стекло толщиной 8 мм стоит в плоскости Z = 0, его середина при Z = 0. Само стекло в файл не входит.',
    ...modelRules(part),
    'Материалы по именам: `metal` для металла (цвет меняется в программе), `rubber` для прокладок, `pvc` для прозрачного пластика.',
    'Чистая сетка с верными нормалями, до 200 КБ. Без логотипов, подписей и фона.',
  ];
  const views = model ? ' или виды из `example/views` в порядке front, left, back, right' : '';

  return `# ${part.sku}. ${part.name}

Построй точную 3D-модель этой детали. Источник: каталог фурнитуры, PDF, стр. ${part.pdf_page}.

## Чему верить
1. ${mainSource}
2. Фото из \`photo\`: внешний вид, фаски, мелкие детали.
3. Чего нет ни на чертеже, ни на фото, не выдумывай молча. Прими значение и перечисли такие места в ответе.
${factsSection(part)}${printedSection(printed)}
## Какой должна быть модель
${bullets(requirements)}
${exampleSection(model)}
## Что куда загружать
- Генератор по картинкам (Meshy, Tripo и похожие): только файлы из \`photo\`${views}, текст из \`PROMPT_EN.txt\`. Чертежи с размерами туда не загружайте. Точных миллиметров такой сервис не даёт.
- ИИ, который пишет код или строит CAD: весь архив.
${components.length ? section('Детали набора', bullets(components)) : ''}
## Файлы
${bullets(files)}
`;
}
