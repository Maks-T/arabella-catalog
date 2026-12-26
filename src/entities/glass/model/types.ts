export type GlassKind = 'clear' | 'frosted' | 'fluted' | 'triplex';

/** Как стекло выглядит в 3D-виде душевой */
export interface GlassLook {
  color: string;
  opacity: number;
  roughness: number;
  fluted?: boolean;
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
