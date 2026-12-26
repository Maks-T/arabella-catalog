import { type PointerEvent, useEffect, useRef, useState } from 'react';

import { type Part, useCatalog } from '@/entities/catalog';
import {
  ArrowButton,
  PICTURE_TITLES,
  type PictureKind,
  pictureName,
  type RenderedKind,
  useTint,
} from '@/entities/part';
import { loadPicture } from '@/shared/api';
import { cx } from '@/shared/lib/format';
import { Sprite } from '@/shared/ui';

import s from './part-gallery.module.css';

const SWIPE_PX = 40;

/** Картинка, снятая с 3D-модели, грузится при показе */
function RenderedPicture({ part, kind }: { part: Part; kind: RenderedKind }) {
  const pack = useCatalog().models[part.id]!.k;
  const tint = useTint(part);
  const name = pictureName(part, kind);
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const loaded = await loadPicture(pack, name);
        if (!cancelled) setUrl(loaded);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [pack, name]);

  if (failed) return 'Картинка не загрузилась. Откройте вкладку ещё раз.';
  return (
    url && (
      <img
        src={url}
        alt={`${part.sku}, ${PICTURE_TITLES[kind].toLowerCase()}`}
        width={1000}
        height={750}
        style={kind === 'a' ? tint : undefined}
      />
    )
  );
}

interface PartGalleryProps {
  part: Part;
  pictures: PictureKind[];
  current?: PictureKind;
  onStep: (step: 1 | -1) => void;
  className?: string;
}

/** Картинки детали: листаются стрелками и смахиванием */
export function PartGallery({ part, pictures, current, onStep, className }: PartGalleryProps) {
  const start = useRef<[number, number] | null>(null);
  const rendered = !!current && current !== 'pdf';

  const onPointerUp = (event: PointerEvent) => {
    if (!start.current) return;
    const dx = event.clientX - start.current[0];
    const dy = event.clientY - start.current[1];
    start.current = null;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) onStep(dx < 0 ? 1 : -1);
  };

  return (
    <div
      className={cx(s.picture, rendered && s.rendered, className)}
      onPointerDown={(event) => {
        const onButton = (event.target as Element).closest('button');
        start.current = onButton ? null : [event.clientX, event.clientY];
      }}
      onPointerUp={onPointerUp}
    >
      {rendered ? (
        <RenderedPicture key={current} part={part} kind={current} />
      ) : (
        <Sprite sprite={part.im.photo} maxHeight={420} alt={`Картинка из PDF, ${part.sku}`} />
      )}
      {pictures.length > 1 && (
        <>
          <ArrowButton direction="previous" onClick={() => onStep(-1)} />
          <ArrowButton direction="next" onClick={() => onStep(1)} />
        </>
      )}
    </div>
  );
}
