import type { Catalog, Part, TypeSlot } from '@/entities/catalog/@x/assembly';
import type { Configuration } from '@/entities/configuration/@x/assembly';

export type PanelKind = 'fixed' | 'door';
export type HingeSide = 'left' | 'right';
export type EdgeKind = 'wall' | 'free';

export interface Panel {
  kind: PanelKind;
  /** Ширина в мм так, как набрана */
  width: number | string;
  hinges: HingeSide;
}

/** Своя схема: стёкла слева направо, узлы на стыках выводятся сами */
export interface Scheme {
  left: EdgeKind;
  right: EdgeKind;
  rod: boolean;
  panels: Panel[];
  /** Углы стыков между соседними стёклами */
  angles: number[];
}

export interface ExtraPart {
  id: string;
  qty: number;
}

export interface AssemblyState {
  /** Тип душевой, 0: своя схема */
  baseId: number;
  /** Ключи ниже: «тип:узел» */
  selected: Record<string, string>;
  skipped: Record<string, 1>;
  quantities: Record<string, number>;
  /** Детали, добавленные вручную, по типам */
  extras: Record<string, ExtraPart[]>;
  scheme: Scheme;
  openSlot: string;
}

/** Всё, от чего зависит состав набора */
export interface AssemblyInput {
  catalog: Catalog;
  config: Configuration;
  assembly: AssemblyState;
}

/** Узел набора с подобранной деталью */
export interface PlanItem {
  key: string;
  number: number;
  slot: TypeSlot;
  part?: Part;
  options: Part[];
  qty: number;
  skipped: boolean;
  /** Выбранная раньше деталь, которая больше не подходит */
  replaced?: Part;
  /** Вес на одну ось петель, кг */
  load: number;
  /** Ни одна петля не держит створку */
  overloaded: boolean;
}
