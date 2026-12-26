import { create } from 'zustand';

import type { Part, PartImage } from '@/entities/catalog';

export interface Drawing {
  part: Part;
  image: PartImage;
  title: string;
  /** Раздел, который открывает артикул. Без него открывается карточка детали */
  hash?: string;
}

interface DrawingsState {
  drawings: Drawing[];
  index: number;
}

export const IMAGE_TITLES: Record<PartImage, string> = {
  drawing: 'Чертёж',
  cutout: 'Вырез в стекле',
  profiles: 'Нижние профили',
  photo: 'Картинка',
};

const IMAGE_ORDER: PartImage[] = ['drawing', 'cutout', 'profiles', 'photo'];

export const useDrawings = create<DrawingsState>(() => ({ drawings: [], index: 0 }));

export const openDrawings = (drawings: Drawing[], index = 0) =>
  useDrawings.setState({ drawings, index: Math.max(0, index) });

export const closeDrawings = () => useDrawings.setState({ drawings: [] });

/** Листает по кругу */
export const showDrawing = (index: number) =>
  useDrawings.setState(({ drawings }) => ({
    index: (index + drawings.length) % drawings.length,
  }));

/** Все изображения детали */
export const partDrawings = (part: Part): Drawing[] =>
  IMAGE_ORDER.filter((image) => part.im[image]).map((image) => ({
    part,
    image,
    title: IMAGE_TITLES[image],
  }));
