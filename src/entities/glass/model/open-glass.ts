import { create } from 'zustand';

/** Стекло, открытое карточкой поверх страницы */
export const useOpenGlass = create<{ id: string | null }>(() => ({ id: null }));

export const openGlass = (id: string) => useOpenGlass.setState({ id });
export const closeGlass = () => useOpenGlass.setState({ id: null });
