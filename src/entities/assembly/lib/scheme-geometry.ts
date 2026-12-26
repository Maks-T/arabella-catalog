import type { Panel, Scheme } from '../model/types';

/** Поля вокруг развёртки: по бокам, сверху и снизу, мм */
export const MARGIN = { side: 170, top: 150, bottom: 270 };

const MIN_WIDTH = 200;
export const MIN_HEIGHT = 500;

export const panelWidth = ({ width }: Pick<Panel, 'width'>) =>
  Math.max(MIN_WIDTH, Number(width) || MIN_WIDTH);

/** Развёртка схемы: стёкла подряд, без углов */
export function schemeGeometry(scheme: Scheme, glassHeight: string) {
  const height = Math.max(MIN_HEIGHT, Number(glassHeight) || 2000);
  let x = MARGIN.side;
  const panels = scheme.panels.map((panel) => {
    const placed = { ...panel, x, width: panelWidth(panel) };
    x += placed.width;
    return placed;
  });
  return {
    panels,
    /** Правый край последнего стекла */
    end: x,
    height,
    viewWidth: x + MARGIN.side,
    viewHeight: height + MARGIN.top + MARGIN.bottom,
  };
}

export type SchemeGeometry = ReturnType<typeof schemeGeometry>;
