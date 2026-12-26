import { X } from 'lucide-react';
import { Dialog as Radix } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { cx } from '@/shared/lib/format';

import { IconButton } from './button';

import s from './dialog.module.css';

interface DialogProps extends ComponentProps<typeof Radix.Content> {
  onClose: () => void;
  /** На весь экран вместо окна */
  fullScreen?: boolean;
}

/** Окно открыто, пока компонент на странице. На телефоне выезжает снизу */
export function Dialog({ onClose, fullScreen, className, children, ...props }: DialogProps) {
  return (
    <Radix.Root open onOpenChange={(open) => !open && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className={s.overlay} />
        <Radix.Content
          className={cx(fullScreen ? s.fullScreen : s.dialog, className)}
          aria-describedby={undefined}
          // Фокус на окне, а не на первой кнопке: иначе у неё сразу всплывёт подсказка
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
          {...props}
        >
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

/** Название окна для программ чтения с экрана, если на экране его нет */
export const HiddenDialogTitle = ({ children }: { children: ReactNode }) => (
  <Radix.Title className={s.hiddenTitle}>{children}</Radix.Title>
);

export function DialogHeader({
  title,
  titleClassName,
  children,
}: {
  title: ReactNode;
  titleClassName?: string;
  children?: ReactNode;
}) {
  return (
    <div className={s.header}>
      <div>
        <Radix.Title className={titleClassName}>{title}</Radix.Title>
        {children}
      </div>
      <Radix.Close asChild>
        <IconButton icon={X} label="Закрыть" />
      </Radix.Close>
    </div>
  );
}

/** Главное действие: на телефоне закреплено внизу окна */
export const DialogFooter = ({ children }: { children: ReactNode }) => (
  <div className={s.footer}>{children}</div>
);
