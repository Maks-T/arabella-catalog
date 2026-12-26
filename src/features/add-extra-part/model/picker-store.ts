import { create } from 'zustand';

interface PickerState {
  open: boolean;
  group: string;
  query: string;
  /** Только под выбранные цвет и стекло */
  fittingOnly: boolean;
}

export const usePicker = create<PickerState>(() => ({
  open: false,
  group: 'all',
  query: '',
  fittingOnly: true,
}));

export const openPicker = () => usePicker.setState({ open: true });
export const closePicker = () => usePicker.setState({ open: false });
