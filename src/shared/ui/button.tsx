import type { LucideIcon } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';

import { cx } from '@/shared/lib/format';

import { Tooltip } from './tooltip';

import s from './button.module.css';

type NativeProps = ButtonHTMLAttributes<HTMLButtonElement>;

interface ButtonProps extends NativeProps {
  variant?: 'primary' | 'outline';
  icon?: LucideIcon;
}

export function Button({
  variant = 'outline',
  icon: Icon,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(s.button, variant === 'primary' && s.primary, className)}
      {...props}
    >
      {Icon && <Icon size={18} aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Ссылка на раздел, которая выглядит как главная кнопка */
export function AnchorButton({ className, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={cx(s.button, s.primary, s.anchor, className)} {...props} />;
}

export function LinkButton({ className, type = 'button', ...props }: NativeProps) {
  return <button type={type} className={cx(s.link, className)} {...props} />;
}

interface IconButtonProps extends Omit<NativeProps, 'children' | 'title' | 'aria-label'> {
  icon: LucideIcon;
  /** Подсказка при наведении и имя кнопки для программ чтения с экрана */
  label: string;
}

/** Кнопка из одной иконки. Подпись обязательна: по ней понятно, что делает кнопка */
export function IconButton({
  icon: Icon,
  label,
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <Tooltip text={label}>
      <button type={type} className={cx(s.icon, className)} aria-label={label} {...props}>
        <Icon size={20} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}
