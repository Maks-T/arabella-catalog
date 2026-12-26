export type GlassKind = 'clear' | 'frosted' | 'fluted' | 'triplex';

/** Как стекло выглядит в 3D-виде душевой */
export interface GlassLook {
  /** Во что окрашивается то, что видно за стеклом */
  tint: string;
  /** Кромка: там свет проходит через всю ширину, цвет гуще */
  edge: string;
  /** Матовое и рифлёное размывают то, что за ними */
  surface: 'smooth' | 'frosted' | 'fluted';
}

export interface Glass {
  /** Код цвета в showers-cpq: glass_id_7 → id_7 */
  id: string;
  name: string;
  /** Для строки параметров: «стекло 8 мм, матовое графит» */
  short: string;
  kind: GlassKind;
  /** Цвет кружочка, как в showers-cpq */
  color: string;
  /** Толщины, мм */
  thickness: number[];
  look: GlassLook;
}
