import { ChevronDown, ChevronUp } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

import type { ShowerType } from '@/entities/catalog/@x/shower';
import type { Sprite as SpriteData } from '@/shared/api';
import { Button, Frame, Sprite, Tooltip } from '@/shared/ui';

import { showForms, useShower } from '../model/shower-store';

import s from './type-tile.module.css';

/** Место схемы на картинке типа: без номера и плана */
const SCHEME = { dx: 20, dy: 30, width: 320, height: 425 };

function schemeSprite({ sp }: ShowerType): SpriteData {
  const [sheet, x, y, , , sheetWidth, sheetHeight] = sp;
  const { dx, dy, width, height } = SCHEME;
  return [sheet, x + dx, y + dy, width, height, sheetWidth, sheetHeight];
}

export const TypeScheme = ({ type, height }: { type: ShowerType; height: number }) => (
  <Sprite sprite={schemeSprite(type)} maxHeight={height} />
);

export interface TileItem {
  id: number;
  title: string;
  note?: string;
  /** Картинка нужной высоты: крупная для плитки и мелкая для полосы */
  picture: (height: number) => ReactNode;
  disabled?: boolean;
  onSelect: () => void;
}

const TILE_PICTURE = 76;
const MINI_PICTURE = 46;

interface CurrentTile {
  item: TileItem;
  current: boolean;
}

const Tile = ({ item, current }: CurrentTile) => (
  <button
    type="button"
    className={s.tile}
    disabled={item.disabled}
    aria-current={current || undefined}
    onClick={() => {
      item.onSelect();
      showForms(false);
    }}
  >
    <Frame className={s.picture}>{item.picture(TILE_PICTURE)}</Frame>
    <b>{item.title}</b>
    {item.note && <small>{item.note}</small>}
  </button>
);

const MiniTile = ({ item, current }: CurrentTile) => (
  <Tooltip text={item.title}>
    <button
      type="button"
      className={s.mini}
      aria-label={item.title}
      aria-current={current || undefined}
      onClick={item.onSelect}
    >
      {item.picture(MINI_PICTURE)}
    </button>
  </Tooltip>
);

/** Отступ слева, чтобы было видно, что полосу можно прокрутить назад */
const SCROLL_GAP = 60;

/** Одна строка: маленькие картинки доступных форм, выбранная подсвечена */
function Strip({ items, current }: { items: TileItem[]; current: number }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = row.current!;
    const tile = element.querySelector<HTMLElement>('[aria-current]');
    if (!tile || element.scrollWidth <= element.clientWidth) return;
    const left = tile.getBoundingClientRect().left - element.getBoundingClientRect().left;
    if (left < 0 || left + tile.offsetWidth > element.clientWidth) {
      element.scrollBy(left - SCROLL_GAP, 0);
    }
  }, [current]);

  return (
    <div className={s.strip}>
      <div ref={row} className={s.minis} role="group" aria-label="Форма душевой">
        {items
          .filter(({ disabled }) => !disabled)
          .map((item) => (
            <MiniTile key={item.id} item={item} current={item.id === current} />
          ))}
      </div>
      <Button icon={ChevronDown} aria-expanded={false} onClick={() => showForms(true)}>
        Все формы
      </Button>
    </div>
  );
}

/** Выбор формы. После выбора плитки сворачиваются в строку под шапкой */
export function Tiles({ items, current }: { items: TileItem[]; current: number }) {
  const open = useShower((state) => state.formsOpen);
  if (!open) return <Strip items={items} current={current} />;
  return (
    <div className={s.all}>
      <div className={s.tiles}>
        {items.map((item) => (
          <Tile key={item.id} item={item} current={item.id === current} />
        ))}
      </div>
      <Button icon={ChevronUp} aria-expanded onClick={() => showForms(false)}>
        Свернуть
      </Button>
    </div>
  );
}
