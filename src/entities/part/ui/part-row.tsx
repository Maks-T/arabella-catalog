import type { ReactNode, Ref } from 'react';

import type { Sprite as SpriteData } from '@/shared/api';
import { cx } from '@/shared/lib/format';
import { Frame, Sprite } from '@/shared/ui';

import { openPart } from '../model/open-part';

import s from './part-row.module.css';

interface PartRowProps {
  ref?: Ref<HTMLDivElement>;
  photo?: SpriteData | null;
  photoAlt?: string;
  /** Что написать вместо фото */
  noPhoto?: string;
  /** Карточка, которую открывает фото */
  partId?: string | null;
  title: ReactNode;
  children?: ReactNode;
  controls?: ReactNode;
  open?: boolean;
  off?: boolean;
}

/** Строка состава: фото, название, артикул и действия */
export function PartRow(props: PartRowProps) {
  const { ref, photo, photoAlt, noPhoto, partId, title, children, controls, open, off } = props;
  const empty = noPhoto !== undefined && !photo;
  return (
    <div ref={ref} className={cx(s.row, open && s.open, off && s.off)}>
      <Frame
        className={cx(s.photo, empty && s.empty, partId && s.clickable)}
        onClick={partId ? () => openPart(partId) : undefined}
      >
        {empty ? noPhoto : <Sprite sprite={photo} maxHeight={84} alt={photoAlt} />}
      </Frame>
      <div>
        <h3>{title}</h3>
        {children}
      </div>
      {controls && <div className={s.controls}>{controls}</div>}
    </div>
  );
}
