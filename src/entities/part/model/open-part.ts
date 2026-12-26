import { create } from 'zustand';

/** Карточка детали поверх страницы. count растёт при каждом открытии */
export const useOpenPart = create<{ id: string | null; count: number }>(() => ({
  id: null,
  count: 0,
}));

export const openPart = (id: string) =>
  useOpenPart.setState(({ count }) => ({ id, count: count + 1 }));

export const closePart = () => useOpenPart.setState({ id: null });
