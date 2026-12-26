import type { Catalog, KitComponent, Part, PartModel } from '@/entities/catalog';
import {
  loadModel,
  loadPrintedDimensions,
  loadProfile,
  type PrintedDimensions,
} from '@/shared/api';
import { makeZip, type ZipFile } from '@/shared/lib/zip';

import { imagePrompt } from './model-rules';
import { partPictureFiles } from './pictures';
import { modelTask } from './task';

const encoder = new TextEncoder();
const textFile = (name: string, text: string): ZipFile => [name, encoder.encode(text)];
const jsonFile = (name: string, data: unknown) => textFile(name, JSON.stringify(data, null, 2));

function dimensionsFile(part: Part, printed: PrintedDimensions[string], model?: PartModel) {
  const { sku, name, group, type, mount, angle, glass_mm, material, finishes, lengths_mm } = part;
  const { sizes, size_table, rod_size, gap_mm, hole_in_glass_mm, cutout_holes_mm } = part;
  return jsonFile('dimensions.json', {
    units: 'mm',
    sku,
    name,
    group,
    type,
    mount,
    angle,
    glass_mm,
    material,
    finishes,
    lengths_mm,
    sizes,
    size_table,
    rod_size,
    gap_mm,
    hole_in_glass_mm,
    cutout_holes_mm,
    printed_on_drawings: printed,
    assumed_in_example: model?.est,
    description: part.description,
    pdf_page: part.pdf_page,
  });
}

/** Детали набора без повторов */
function kitComponents(part: Part): KitComponent[] {
  const all = part.kit?.configurations.flatMap(({ components }) => components) ?? [];
  return [
    ...new Map(all.map((component) => [component.sku ?? component.name, component])).values(),
  ];
}

const componentText = ({ sku, name, qty }: KitComponent, hasCard: boolean) =>
  `${sku ? `${sku}, ` : ''}${name}, ${qty} шт.${hasCard ? '' : ' Отдельной карточки в каталоге нет.'}`;

async function componentFiles(part: Part, { byId }: Catalog) {
  const texts: string[] = [];
  const files: ZipFile[] = [];
  for (const component of kitComponents(part)) {
    const card = component.item_id ? byId[component.item_id] : undefined;
    texts.push(componentText(component, !!card));
    if (card && card !== part) files.push(...(await partPictureFiles(card, `parts/${card.id}/`)));
  }
  return { texts, files };
}

async function exampleFiles(model: PartModel, snapshots: ZipFile[]): Promise<ZipFile[]> {
  const files: ZipFile[] = [[`example/${model.file}.glb`, await loadModel(model.k, model.file)]];
  if (model.profile) {
    files.push(jsonFile('example/section.json', await loadProfile(model.file)));
  }
  return [...files, ...snapshots.map(([name, data]): ZipFile => [`example/views/${name}`, data])];
}

/** Архив по детали для ИИ, который строит 3D-модели: фото, чертежи, размеры, задание */
export async function buildDataset(
  part: Part,
  catalog: Catalog,
  takeSnapshots?: () => Promise<ZipFile[]>
) {
  const model = catalog.models[part.id];
  const pictures = await partPictureFiles(part);
  const printed = (await loadPrintedDimensions())[part.id];
  const components = await componentFiles(part, catalog);
  const example = model ? await exampleFiles(model, (await takeSnapshots?.()) ?? []) : [];

  const files: ZipFile[] = [
    textFile('PROMPT_EN.txt', imagePrompt(part)),
    dimensionsFile(part, printed, model),
    ...pictures,
    ...components.files,
    ...example,
  ];
  const task = modelTask({
    part,
    printed,
    model,
    files: files.map(([name]) => name),
    components: components.texts,
  });
  return makeZip(
    [textFile('ZADANIE.md', task), ...files].map(([name, data]) => [`${part.id}/${name}`, data])
  );
}
