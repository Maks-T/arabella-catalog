import type { ReactNode } from 'react';

import { type Part, useCatalog } from '@/entities/catalog/@x/part';
import { cx } from '@/shared/lib/format';
import { Frame, Sprite } from '@/shared/ui';

import { useTint } from '../lib/use-tint';

import s from './part-face.module.css';

/** Картинка на плитке: главное фото, снятая с модели в выбранном цвете или из PDF */
export function PartFace({
  part,
  fromPdf,
  className,
  children,
}: {
  part: Part;
  fromPdf?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const model = useCatalog().models[part.id];
  const tint = useTint(part);
  const rendered = !!model?.pic && !fromPdf;
  if (rendered && model.ph && !tint) {
    return (
      <Frame className={cx(className, s.rendered, s.cover)}>
        <Sprite sprite={model.ph} maxHeight={400} alt={part.sku} />
        {children}
      </Frame>
    );
  }
  return (
    <Frame className={cx(className, rendered ? s.rendered : s.photo)}>
      {rendered ? (
        <span className={s.tint} style={tint}>
          <Sprite sprite={model.th} maxHeight={180} alt={part.sku} />
        </span>
      ) : (
        <Sprite sprite={part.th} maxHeight={150} alt={`Фото ${part.sku}`} />
      )}
      {children}
    </Frame>
  );
}
