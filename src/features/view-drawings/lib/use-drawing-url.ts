import { useEffect, useState } from 'react';

import type { Sprite } from '@/shared/api';
import { drawingUrl, releaseUrl } from '@/shared/lib/sprite-image';

interface Loaded {
  sprite: Sprite;
  url?: string;
}

/** Адрес чертежа. Пока он грузится, url пустой, при ошибке failed */
export function useDrawingUrl(sprite: Sprite) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let cancelled = false;
    let url = '';
    const load = async () => {
      try {
        url = await drawingUrl(sprite);
        if (cancelled) releaseUrl(url);
        else setLoaded({ sprite, url });
      } catch {
        if (!cancelled) setLoaded({ sprite });
      }
    };
    void load();
    return () => {
      cancelled = true;
      releaseUrl(url);
    };
  }, [sprite]);

  const current = loaded?.sprite === sprite ? loaded : null;
  return { url: current?.url, failed: !!current && !current.url };
}
