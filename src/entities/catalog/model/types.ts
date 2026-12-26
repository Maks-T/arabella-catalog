import type { Point, Sprite } from '@/shared/api';

export type PartImage = 'photo' | 'drawing' | 'cutout' | 'profiles';

export interface KitComponent {
  name: string | null;
  sku: string | null;
  qty: number | null;
  /** Карточка в каталоге, есть не у всех деталей */
  item_id: string | null;
}

export type KitForm = 'set' | 'corner' | 'line' | 'door' | 'ushaped';

export interface KitLimits {
  height_max_mm?: number;
  width_max_mm?: number;
  width_options_mm?: number[];
  sides?: string;
  door_width_max_mm?: number;
  door_height_max_mm?: number;
}

export interface Kit {
  kind: string;
  limits?: KitLimits;
  configurations: { form: KitForm; components: KitComponent[] }[];
  forms: KitForm[];
  types: { id: number; match: 'same' | 'similar' }[];
  /** Исполнения серии */
  variants?: string[];
}

/** Товар каталога. Поля названы так же, как в data/, их пишет разбор PDF */
export interface Part {
  id: string;
  sku: string;
  name: string;
  name_note?: string;
  section: string;
  pdf_page: number;
  catalog_page: number;
  material?: string;
  description?: string[];
  notes?: string[];
  features?: string[];
  /** Деталь для душевой */
  shower?: boolean;
  group?: string;
  type?: string;
  mount?: string;
  angle?: number;
  side?: 'left' | 'right';
  glass_mm?: [number, number];
  glass_options?: number[];
  /** Коды покрытий поставщика */
  finishes?: string[];
  furniture_type_ids?: string[];
  seal_colors?: string[];
  lengths_mm?: number[];
  max_door_weight_kg?: number;
  size_table?: Record<string, string | number>[];
  sizes?: string[];
  rod_shape?: string;
  rod_size?: string;
  gap_mm?: number;
  hole_in_glass_mm?: number;
  cutout_holes_mm?: number[];
  /** Комплекты, куда входит деталь */
  in_kits?: string[];
  kit?: Kit;
  /** Миниатюра */
  th: Sprite | null;
  im: Partial<Record<PartImage, Sprite>>;
  /** Другие фото с подписями */
  ex: [label: string | null, sprite: Sprite | null][];
}

export interface TypeSlot {
  slot: string;
  label: string;
  qty: number;
  recommended: boolean;
  items: string[];
  /** Места на схеме в процентах */
  points: Point[];
}

export interface TypeKit {
  id: string;
  match: 'same' | 'similar';
  note: string;
  form: KitForm;
  qty: number;
}

export interface ShowerType {
  id: number;
  title: string;
  form_type: string | null;
  door_type_id: string;
  slots: TypeSlot[];
  kits: TypeKit[];
  /** Схема и план */
  sp: Sprite;
}

export interface ReadyShower {
  id: string;
  source: string;
  title: string;
  form?: string;
  kit_id?: string;
}

export interface FinishCode {
  code: string;
  name: string;
  furniture_type_id: string | null;
}

/** ui.json */
export interface CatalogUi {
  types: ShowerType[];
  showers: ReadyShower[];
  fin: FinishCode[];
  /** Цвета фурнитуры: название и образец */
  FL: Record<string, [name: string, color: string]>;
  /** Названия видов деталей */
  TL: Record<string, string>;
}

/** Стекло на 3D-сцене, мм */
export interface GlassPane {
  pane?: number[];
  cut?: [x: number, bottom: number, top: number];
  cutp?: Point[];
  hole?: number[];
  holes?: number[][];
  /** Место [x, z] и угол вокруг Y */
  at?: Point;
  turn?: number;
  /** Толщина */
  pt?: number;
}

/** m3d/models.json */
export interface PartModel extends GlassPane {
  file: string;
  /** Адрес отдельного GLB. Если он есть, модель берётся из него, а не из набора k */
  url?: string;
  /** Номер файла с моделью и картинками */
  k: number;
  /** Ракурс */
  photo: [number, number, number];
  zoom?: number;
  swing?: boolean | 'bend';
  range?: [number, number];
  profile?: boolean | number;
  max?: number;
  pane2?: GlassPane;
  pane3?: GlassPane;
  /** Размеры с чертежа и принятые без чертежа */
  dims: string[];
  est: string[];
  /** Готовые картинки: s на камне, f студия, a без фона */
  pic?: string;
  /** Миниатюра без фона, её можно перекрасить */
  th?: Sprite;
  /** Главное фото для плитки, только в хроме */
  ph?: Sprite;
}

export interface Catalog {
  parts: Part[];
  byId: Record<string, Part>;
  /** Строка для поиска по каждой детали */
  searchIndex: Record<string, string>;
  types: ShowerType[];
  showers: ReadyShower[];
  finishCodes: FinishCode[];
  finishes: CatalogUi['FL'];
  typeLabels: CatalogUi['TL'];
  models: Partial<Record<string, PartModel>>;
}
