/** Замечание проверки: error мешает собрать душевую, warning стоит перепроверить */
export interface Note {
  level: 'error' | 'warning';
  text: string;
  /** Узел схемы, к которому относится замечание */
  node?: { slot: string; number: number };
}

export const NOTE_ACTION = { error: 'Исправить', warning: 'Проверить' };
