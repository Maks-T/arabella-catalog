import { create } from 'zustand';

export const useToast = create<{ text: string; count: number }>(() => ({ text: '', count: 0 }));

export const showToast = (text: string) =>
  useToast.setState(({ count }) => ({ text, count: count + 1 }));
