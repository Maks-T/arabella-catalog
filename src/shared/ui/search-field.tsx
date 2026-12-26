import { Search } from 'lucide-react';

import { cx } from '@/shared/lib/format';

import s from './search-field.module.css';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Имя поля для программ чтения с экрана */
  label: string;
  placeholder: string;
  className?: string;
}

export function SearchField({ value, onChange, label, placeholder, className }: SearchFieldProps) {
  return (
    <label className={cx(s.search, className)}>
      <Search size={18} aria-hidden="true" />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        enterKeyHint="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
