import { type RefObject, useEffect, useImperativeHandle, useRef, useState } from 'react';

import type { Sprite } from '@/shared/api';

import { listenGestures } from '../lib/gestures';
import { useDrawingUrl } from '../lib/use-drawing-url';
import { fitView, panView, type View, zoomView } from '../lib/zoom';

import s from './drawings-dialog.module.css';

export interface CanvasHandle {
  zoom: (factor: number) => void;
  fit: () => void;
}

const DOUBLE_CLICK_ZOOM = 3;
/** Подпись о загрузке появляется, только если чертёж не успел открыться сразу */
const LOADING_DELAY_MS = 250;

function useLoadingText(loading: boolean) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLate(true), LOADING_DELAY_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [loading]);
  return loading && late ? 'Загружаю чертёж' : '';
}

/** Чертёж с увеличением и перетаскиванием. Смена sprite монтирует его заново */
export function DrawingCanvas({
  sprite,
  alt,
  handle,
  onSwipe,
}: {
  sprite: Sprite;
  alt: string;
  handle: RefObject<CanvasHandle | null>;
  onSwipe: (step: 1 | -1) => void;
}) {
  const area = useRef<HTMLDivElement>(null);
  const swipe = useRef(onSwipe);
  const scale = useRef(1);
  const [view, setView] = useState<View | null>(null);
  const { url, failed } = useDrawingUrl(sprite);
  const loadingText = useLoadingText(!url && !failed);

  useEffect(() => {
    swipe.current = onSwipe;
  }, [onSwipe]);

  useEffect(() => {
    scale.current = view?.scale ?? 1;
  }, [view]);

  const size = () => area.current!.getBoundingClientRect();
  const fit = () => setView(fitView(size(), { width: sprite[3], height: sprite[4] }));
  const zoom = (factor: number, center?: [number, number]) =>
    setView((current) => current && zoomView(current, size(), factor, center));

  useImperativeHandle(handle, () => ({ zoom, fit }));

  useEffect(() => {
    const element = area.current!;
    const refit = () =>
      setView(fitView(element.getBoundingClientRect(), { width: sprite[3], height: sprite[4] }));
    const update = (change: (view: View) => View) =>
      setView((current) => current && change(current));
    const rect = () => element.getBoundingClientRect();
    // Размер появляется, когда откроется окно, и меняется вместе с ним
    const resizeObserver = new ResizeObserver(refit);
    resizeObserver.observe(element);
    const stop = listenGestures(element, {
      onPan: (dx, dy) => update((current) => panView(current, rect(), dx, dy)),
      onZoom: (factor, center) => update((current) => zoomView(current, rect(), factor, center)),
      onSwipe: (step) => {
        // Увеличенный чертёж перетаскивают, а не листают
        if (scale.current === 1) swipe.current(step);
      },
      onDoubleClick: (at) =>
        update((current) =>
          zoomView(current, rect(), current.scale > 1 ? 0 : DOUBLE_CLICK_ZOOM, at)
        ),
    });
    return () => {
      stop();
      resizeObserver.disconnect();
    };
  }, [sprite]);

  return (
    <div ref={area} className={s.area}>
      {url && view && (
        <img
          src={url}
          alt={alt}
          draggable={false}
          style={{
            width: view.width * view.scale,
            height: view.height * view.scale,
            translate: `${view.x}px ${view.y}px`,
          }}
        />
      )}
      <span>{failed ? 'Не удалось загрузить чертёж' : loadingText}</span>
    </div>
  );
}
