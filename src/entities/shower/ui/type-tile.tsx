import { type ReactNode, useEffect, useRef } from 'react';

import type { ShowerType } from '@/entities/catalog/@x/shower';
import type { Sprite as SpriteData } from '@/shared/api';
import { Frame, Sprite } from '@/shared/ui';

import s from './type-tile.module.css';

/** Место схемы на картинке типа: без номера и плана */
const SCHEME = { dx: 20, dy: 30, width: 320, height: 425 };

function schemeSprite({ sp }: ShowerType): SpriteData {
  const [sheet, x, y, , , sheetWidth, sheetHeight] = sp;
  const { dx, dy, width, height } = SCHEME;
  return [sheet, x + dx, y + dy, width, height, sheetWidth, sheetHeight];
}

export const TypeScheme = ({ type }: { type: ShowerType }) => (
  <Sprite sprite={schemeSprite(type)} maxHeight={118} />
);

interface TileProps {
  title: string;
  note?: string;
  picture: ReactNode;
  current: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export const Tile = ({ title, note, picture, current, disabled, onSelect }: TileProps) => (
  <button
    type="button"
    className={s.tile}
    disabled={disabled}
    aria-current={current || undefined}
    onClick={onSelect}
  >
    <Frame className={s.picture}>{picture}</Frame>
    <b>{title}</b>
    {note && <small>{note}</small>}
  </button>
);

/** Отступ слева, чтобы было видно, что плитки можно прокрутить назад */
const SCROLL_GAP = 60;

/** Ряд плиток. На телефоне прокручивается к выбранной */
export function Tiles({ current, children }: { current: number; children: ReactNode }) {
  const tiles = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = tiles.current!;
    const tile = row.querySelector<HTMLElement>('[aria-current]');
    if (!tile || row.scrollWidth <= row.clientWidth) return;
    const left = tile.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + tile.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = left - SCROLL_GAP;
    }
  }, [current]);

  return (
    <div ref={tiles} className={s.tiles}>
      {children}
    </div>
  );
}
