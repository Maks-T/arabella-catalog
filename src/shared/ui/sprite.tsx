import type { HTMLAttributes } from 'react';

import { sheetUrl, type Sprite as SpriteData } from '@/shared/api';
import { cx } from '@/shared/lib/format';

import s from './sprite.module.css';

const offset = (position: number, free: number) =>
  free ? ((position / free) * 100).toFixed(3) : 0;

/** Картинка с листа. maxHeight ограничивает высоту, шире оригинала картинка не бывает */
export function Sprite({
  sprite,
  maxHeight,
  alt,
}: {
  sprite?: SpriteData | null;
  maxHeight: number;
  alt?: string;
}) {
  if (!sprite) return <span className={s.empty}>В каталоге без фото</span>;
  const [sheet, x, y, width, height, sheetWidth, sheetHeight] = sprite;
  return (
    <span
      className={s.sprite}
      role={alt ? 'img' : undefined}
      aria-label={alt}
      style={{
        backgroundImage: `url(${sheetUrl(sheet)})`,
        width: `${Math.min(width, (maxHeight * width) / height).toFixed(1)}px`,
        aspectRatio: `${width}/${height}`,
        backgroundSize: `${(sheetWidth / width) * 100}% ${(sheetHeight / height) * 100}%`,
        backgroundPosition: `${offset(x, sheetWidth - width)}% ${offset(y, sheetHeight - height)}%`,
      }}
    />
  );
}

export function Frame({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx(s.frame, className)} {...props} />;
}
