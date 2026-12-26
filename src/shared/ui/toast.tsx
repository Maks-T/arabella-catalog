import { useEffect, useRef } from 'react';

import { useToast } from './toast-store';

import s from './toast.module.css';

const VISIBLE_MS = 2600;

export function Toaster() {
  const { text, count } = useToast();
  const toast = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = toast.current!;
    if (!count) return;
    // Каждый показ заново поднимает подсказку над открытым окном
    element.hidePopover();
    element.showPopover();
    const timer = setTimeout(() => element.hidePopover(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [count]);

  return (
    <div ref={toast} popover="manual" role="status" aria-live="polite" className={s.toast}>
      {text}
    </div>
  );
}
