export const cx = (...items: (string | false | null | undefined)[]) =>
  items.filter(Boolean).join(' ');

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** 1 проект, 2 проекта, 5 проектов */
export function plural(n: number, one: string, few: string, many: string) {
  const unit = n % 10;
  const tens = n % 100;
  if (unit === 1 && tens !== 11) return `${n} ${one}`;
  if (unit > 1 && unit < 5 && (tens < 12 || tens > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

export const formatRange = (range?: number[]) => {
  if (!range) return '';
  return range[0] === range[1] ? `${range[0]} мм` : `${range[0]}–${range[1]} мм`;
};

export const formatDate = (date: Date) => date.toLocaleDateString('ru-RU');

/** Количество штук: целое от 1 до 99 */
export const clampQuantity = (value: string, max = 99) =>
  Math.min(max, Math.max(1, Math.round(Number(value)) || 1));
