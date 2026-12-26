export interface Size {
  width: number;
  height: number;
}

/** Картинка на экране: размер без увеличения, масштаб и сдвиг */
export interface View extends Size {
  scale: number;
  x: number;
  y: number;
}

const MAX_SCALE = 12;
/** Насколько картинку можно увести от края экрана */
const OVERSCROLL = 60;

export function fitView(area: Size, image: Size): View {
  const sideMargin = area.width > 700 ? 150 : 24;
  const ratio = Math.min(
    (area.width - sideMargin) / image.width,
    (area.height - 30) / image.height
  );
  const width = image.width * ratio;
  const height = image.height * ratio;
  return {
    width,
    height,
    scale: 1,
    x: (area.width - width) / 2,
    y: (area.height - height) / 2,
  };
}

const clampOffset = (offset: number, size: number, area: number) =>
  size <= area
    ? (area - size) / 2
    : Math.min(OVERSCROLL, Math.max(area - size - OVERSCROLL, offset));

const keepInside = (view: View, area: Size): View => ({
  ...view,
  x: clampOffset(view.x, view.width * view.scale, area.width),
  y: clampOffset(view.y, view.height * view.scale, area.height),
});

export const panView = (view: View, area: Size, dx: number, dy: number) =>
  view.scale > 1 ? keepInside({ ...view, x: view.x + dx, y: view.y + dy }, area) : view;

/** Меняет масштаб так, чтобы точка под курсором осталась на месте */
export function zoomView(
  view: View,
  area: Size,
  factor: number,
  [cx, cy] = [area.width / 2, area.height / 2]
): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale * factor));
  if (scale === 1) {
    return {
      ...view,
      scale,
      x: (area.width - view.width) / 2,
      y: (area.height - view.height) / 2,
    };
  }
  const ratio = scale / view.scale;
  return keepInside(
    { ...view, scale, x: cx - (cx - view.x) * ratio, y: cy - (cy - view.y) * ratio },
    area
  );
}
