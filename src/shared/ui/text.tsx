import type { HTMLAttributes, ReactNode } from 'react';

import { cx } from '@/shared/lib/format';

import s from './text.module.css';

export function Sku({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx(s.sku, className)}>{children}</span>;
}

type MutedProps = HTMLAttributes<HTMLElement> & { as?: 'p' | 'span'; small?: boolean };

export function Muted({ as: Tag = 'p', small, className, ...props }: MutedProps) {
  return <Tag className={cx(s.muted, small && s.small, className)} {...props} />;
}

export function Warning({ children }: { children: ReactNode }) {
  return <p className={s.warning}>{children}</p>;
}

/** Номер узла или стекла в кружке */
export function NumberBadge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx(s.badge, className)}>{children}</span>;
}
