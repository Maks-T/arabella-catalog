import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { Sprite as SpriteData } from '@/shared/api';
import { cx } from '@/shared/lib/format';
import { findVector, releaseUrl, svgUrl } from '@/shared/lib/sprite-image';
import { Sprite } from '@/shared/ui';

import s from './kit-picture.module.css';

const MIN_HEIGHT = 200;

/** Векторный чертёж вместо картинки, если он есть */
function useVectorUrl(sprite: SpriteData, enabled: boolean) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let created = '';
    const load = async () => {
      const svg = await findVector(sprite);
      if (cancelled || !svg) return;
      created = svgUrl(svg);
      setUrl(created);
    };
    void load();
    return () => {
      cancelled = true;
      releaseUrl(created);
    };
  }, [sprite, enabled]);
  return url;
}

/** Чертёж, картинка или схема проекта. Смена картинки монтирует компонент заново */
export function KitPicture({
  sprite,
  alt,
  vector,
  onOpen,
}: {
  sprite: SpriteData;
  alt: string;
  vector: boolean;
  onOpen?: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(MIN_HEIGHT);
  const url = useVectorUrl(sprite, vector);

  useLayoutEffect(() => {
    setHeight(Math.max(MIN_HEIGHT, box.current!.clientHeight));
  }, []);

  return (
    <div ref={box} className={cx(s.picture, onOpen && s.zoomable)} onClick={onOpen}>
      {url ? <img src={url} alt={alt} /> : <Sprite sprite={sprite} maxHeight={height} alt={alt} />}
    </div>
  );
}
