import { Tooltip as Radix } from 'radix-ui';
import type { ReactElement } from 'react';

import s from './tooltip.module.css';

export const TooltipProvider = Radix.Provider;

/** Подсказка при наведении и при фокусе с клавиатуры */
export const Tooltip = ({ text, children }: { text: string; children: ReactElement }) => (
  <Radix.Root>
    <Radix.Trigger asChild>{children}</Radix.Trigger>
    <Radix.Portal>
      <Radix.Content className={s.tooltip} sideOffset={6} collisionPadding={8}>
        {text}
      </Radix.Content>
    </Radix.Portal>
  </Radix.Root>
);
