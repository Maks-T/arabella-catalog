type Position = [x: number, y: number];

interface GestureHandlers {
  onPan: (dx: number, dy: number) => void;
  onZoom: (factor: number, center: Position) => void;
  onSwipe: (step: 1 | -1) => void;
  onDoubleClick: (at: Position) => void;
}

const SWIPE_PX = 60;
/** deltaMode отличается от нуля у колёс, которые считают строками */
const WHEEL_SPEED = { pixels: 0.0016, lines: 0.05 };

const distance = ([a, b]: Position[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const middle = ([a, b]: Position[]): Position => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

const onButton = (event: Event) => (event.target as Element).closest('button') !== null;

/** Колесо, щипок, перетаскивание и смахивание. Возвращает отписку */
export function listenGestures(element: HTMLElement, handlers: GestureHandlers) {
  const pointers = new Map<number, Position>();
  const controller = new AbortController();
  const { signal } = controller;
  let start: Position = [0, 0];
  let pinch = 0;
  let pinched = false;

  const local = ([x, y]: Position): Position => {
    const { left, top } = element.getBoundingClientRect();
    return [x - left, y - top];
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const speed = event.deltaMode ? WHEEL_SPEED.lines : WHEEL_SPEED.pixels;
    handlers.onZoom(Math.exp(-event.deltaY * speed), local([event.clientX, event.clientY]));
  };

  const onDown = (event: PointerEvent) => {
    if (onButton(event)) return;
    element.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size === 1) {
      start = [event.clientX, event.clientY];
      pinched = false;
    } else {
      pinch = distance([...pointers.values()]);
      pinched = true;
    }
  };

  const onMove = (event: PointerEvent) => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    if (pointers.size === 1) {
      handlers.onPan(event.clientX - previous[0], event.clientY - previous[1]);
    }
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.size !== 2) return;
    const positions = [...pointers.values()];
    const next = distance(positions);
    if (pinch) handlers.onZoom(next / pinch, local(middle(positions)));
    pinch = next;
  };

  const onUp = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    pinch = 0;
    if (event.type !== 'pointerup' || pointers.size || pinched) return;
    const dx = event.clientX - start[0];
    const dy = event.clientY - start[1];
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) handlers.onSwipe(dx < 0 ? 1 : -1);
  };

  const onDoubleClick = (event: MouseEvent) => {
    if (!onButton(event)) handlers.onDoubleClick(local([event.clientX, event.clientY]));
  };

  element.addEventListener('wheel', onWheel, { passive: false, signal });
  element.addEventListener('pointerdown', onDown, { signal });
  element.addEventListener('pointermove', onMove, { signal });
  element.addEventListener('pointerup', onUp, { signal });
  element.addEventListener('pointercancel', onUp, { signal });
  element.addEventListener('dblclick', onDoubleClick, { signal });
  return () => controller.abort();
}
