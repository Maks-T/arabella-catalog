import type { HTMLAttributes, ReactNode, Ref } from 'react';

import { cx } from '@/shared/lib/format';

import { Muted } from './text';

import s from './layout.module.css';

type DivProps = HTMLAttributes<HTMLDivElement>;

export const Actions = ({ className, ...props }: DivProps) => (
  <div className={cx(s.actions, className)} {...props} />
);

export const CardGrid = ({ className, ...props }: DivProps) => (
  <div className={cx(s.cardGrid, className)} {...props} />
);

export function PageHeading({
  title,
  hint,
  action,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
}) {
  return (
    <div className={s.heading}>
      <div>
        <h2>{title}</h2>
        <Muted>{hint}</Muted>
      </div>
      {action}
    </div>
  );
}

/** Экран подбора: слева закреплён чертёж с параметрами, справа список деталей */
export function Workspace({
  ref,
  side,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  side: ReactNode;
  children: ReactNode;
}) {
  return (
    <div ref={ref} className={s.workspace}>
      <div className={s.side}>{side}</div>
      <div>{children}</div>
    </div>
  );
}

export function Stage({
  children,
  bar,
  areaClassName,
}: {
  children: ReactNode;
  bar?: ReactNode;
  areaClassName?: string;
}) {
  return (
    <div className={s.stage}>
      <div className={cx(s.stageArea, areaClassName)}>{children}</div>
      {bar && <div className={s.stageBar}>{bar}</div>}
    </div>
  );
}
