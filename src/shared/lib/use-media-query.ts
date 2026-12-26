import { useSyncExternalStore } from 'react';

/** Узкий экран: здесь панели становятся шторками снизу */
export const NARROW_SCREEN = '(max-width: 1000px)';
/** Палец вместо мыши: системный список удобнее нарисованного */
const TOUCH = '(pointer: coarse)';

export const useMediaQuery = (query: string) =>
  useSyncExternalStore(
    (onChange) => {
      const media = matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => matchMedia(query).matches
  );

export const useTouch = () => useMediaQuery(TOUCH);
