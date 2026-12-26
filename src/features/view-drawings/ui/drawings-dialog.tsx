import { ChevronLeft, ChevronRight, Scan, X, ZoomIn, ZoomOut } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef } from 'react';

import { closePart, openPart } from '@/entities/part';
import { cx } from '@/shared/lib/format';
import { navigate } from '@/shared/lib/hash-route';
import { Dialog, HiddenDialogTitle, IconButton, LinkButton, Muted, Sku, Sprite } from '@/shared/ui';

import {
  closeDrawings,
  type Drawing,
  IMAGE_TITLES,
  showDrawing,
  useDrawings,
} from '../model/drawings-store';

import { type CanvasHandle, DrawingCanvas } from './drawing-canvas';

import s from './drawings-dialog.module.css';

const ZOOM_STEP = 1.5;

/** Артикул ведёт к товару: в его раздел или в карточку */
function openSource({ part, hash }: Drawing) {
  closeDrawings();
  if (hash) {
    closePart();
    navigate(hash);
  } else openPart(part.id);
}

function Thumbnails({ drawings, index }: { drawings: Drawing[]; index: number }) {
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const current = row.current!.children[index] as HTMLElement;
    row.current!.scrollLeft =
      current.offsetLeft - (row.current!.clientWidth - current.offsetWidth) / 2;
  }, [index]);

  return (
    <div ref={row} className={s.thumbs}>
      {drawings.map(({ part, image }, i) => (
        <button
          key={`${part.id}-${image}-${i}`}
          type="button"
          aria-label={part.sku}
          aria-current={i === index || undefined}
          onClick={() => showDrawing(i)}
        >
          <Sprite sprite={part.im[image]} maxHeight={56} />
        </button>
      ))}
    </div>
  );
}

function DrawingsViewer({ drawings, index }: { drawings: Drawing[]; index: number }) {
  const canvas = useRef<CanvasHandle>(null);
  const drawing = drawings[index];
  const { part, image, title } = drawing;
  const many = drawings.length > 1;
  const step = (by: 1 | -1) => {
    if (many) showDrawing(index + by);
  };
  const zoomIn = () => canvas.current?.zoom(ZOOM_STEP);
  const zoomOut = () => canvas.current?.zoom(1 / ZOOM_STEP);
  const fit = () => canvas.current?.fit();

  const keys: Partial<Record<string, () => void>> = {
    ArrowLeft: () => step(-1),
    ArrowRight: () => step(1),
    '+': zoomIn,
    '=': zoomIn,
    '-': zoomOut,
    '0': fit,
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  return (
    <Dialog fullScreen className={s.viewer} onClose={closeDrawings} onKeyDown={onKeyDown}>
      <HiddenDialogTitle>Просмотр чертежей</HiddenDialogTitle>
      <div className={s.bar}>
        <p>
          <LinkButton onClick={() => openSource(drawing)}>
            <Sku>{part.sku}</Sku>
          </LinkButton>{' '}
          <Muted as="span">{title}</Muted>
        </p>
        <Muted as="span">
          {index + 1} из {drawings.length}
        </Muted>
        <IconButton className={s.zoom} icon={ZoomOut} label="Уменьшить" onClick={zoomOut} />
        <IconButton className={s.zoom} icon={ZoomIn} label="Увеличить" onClick={zoomIn} />
        <IconButton icon={Scan} label="Показать целиком" onClick={fit} />
        <IconButton icon={X} label="Закрыть" onClick={closeDrawings} />
      </div>
      <div className={s.stage}>
        <DrawingCanvas
          key={`${part.id}-${image}`}
          sprite={part.im[image]!}
          alt={`${IMAGE_TITLES[image]} ${part.sku}`}
          handle={canvas}
          onSwipe={step}
        />
        {many && (
          <>
            <IconButton
              className={cx(s.step, s.previous)}
              icon={ChevronLeft}
              label="Предыдущий чертёж"
              onClick={() => step(-1)}
            />
            <IconButton
              className={cx(s.step, s.next)}
              icon={ChevronRight}
              label="Следующий чертёж"
              onClick={() => step(1)}
            />
          </>
        )}
      </div>
      {many && <Thumbnails drawings={drawings} index={index} />}
    </Dialog>
  );
}

/** Чертежи на весь экран: листание, увеличение, миниатюры */
export function DrawingsDialog() {
  const { drawings, index } = useDrawings();
  return drawings.length > 0 && <DrawingsViewer drawings={drawings} index={index} />;
}
