import { ChevronLeft, ChevronRight } from 'lucide-react';

import { cx } from '@/shared/lib/format';

import s from './arrow.module.css';

/** Стрелка листания картинок */
export function ArrowButton({
  direction,
  onClick,
}: {
  direction: 'previous' | 'next';
  onClick: () => void;
}) {
  const previous = direction === 'previous';
  const Icon = previous ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      className={cx(s.arrow, s[direction])}
      aria-label={previous ? 'Предыдущая картинка' : 'Следующая картинка'}
      onClick={onClick}
    >
      <Icon size={24} aria-hidden="true" />
    </button>
  );
}

/** Та же стрелка внутри плитки: плитка сама кнопка, поэтому здесь span */
export function FlipArrow({ className, onFlip }: { className?: string; onFlip: () => void }) {
  return (
    <span
      className={cx(s.arrow, s.next, className)}
      title="Другая картинка"
      onClick={(event) => {
        event.stopPropagation();
        onFlip();
      }}
    >
      <ChevronRight size={20} aria-hidden="true" />
    </span>
  );
}
