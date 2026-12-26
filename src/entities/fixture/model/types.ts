export type FixtureCategory = 'shower' | 'drain' | 'bath' | 'toilet' | 'sink' | 'accessory';
export type FixtureMount = 'wall' | 'floor' | 'top' | 'builtin' | 'ceiling';
export type FixtureShape = 'round' | 'square';

/** Сантехника или аксессуар. Марка, артикул и цена появятся вместе с каталогами брендов */
export interface Fixture {
  id: string;
  name: string;
  category: FixtureCategory;
  mount: FixtureMount;
  shape?: FixtureShape;
  /** Главные размеры словами */
  size: string;
  /** Габарит модели, мм: ширина, высота, глубина */
  box: [number, number, number];
  /** Цвета металла. Пусто: металла нет или он не меняется */
  finishes: string[];
  /** Ракурс */
  photo: [number, number, number];
  /** Точка модели, которая стоит в нуле координат */
  origin: string;
  triangles: number;
  kb: number;
  brand?: string;
  sku?: string;
}
