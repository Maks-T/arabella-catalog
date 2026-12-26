import { create } from 'zustand';

import { loadFixtures } from '../api/load-fixtures';

import type { Fixture } from './types';

interface FixtureState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  fixtures: Fixture[];
  /** Карточка, открытая поверх страницы */
  openId: string | null;
  /** Цвет, выбранный у отдельных товаров */
  chosen: Partial<Record<string, string>>;
}

export const useFixtures = create<FixtureState>(() => ({
  status: 'idle',
  fixtures: [],
  openId: null,
  chosen: {},
}));

const { getState, setState } = useFixtures;

/** Данные грузятся при первом входе в раздел. После ошибки загрузку можно повторить */
export async function ensureFixtures() {
  if (['loading', 'ready'].includes(getState().status)) return;
  setState({ status: 'loading' });
  try {
    setState({ status: 'ready', fixtures: await loadFixtures() });
  } catch (error) {
    console.error(error);
    setState({ status: 'error' });
  }
}

export const openFixture = (id: string) => setState({ openId: id });
export const closeFixture = () => setState({ openId: null });

export const chooseFixtureFinish = (id: string, finish: string) =>
  setState(({ chosen }) => ({ chosen: { ...chosen, [id]: finish } }));

/** Новый фильтр по цвету важнее цвета, выбранного раньше */
export const forgetFixtureFinishes = () => setState({ chosen: {} });

/** Выбранный цвет, иначе подходящий из preferred, иначе первый */
export function fixtureFinish(
  { id, finishes }: Fixture,
  chosen: FixtureState['chosen'],
  preferred: readonly string[] = []
) {
  const known = chosen[id] ?? preferred.find((finish) => finishes.includes(finish));
  return known ?? finishes[0] ?? 'chrome';
}
