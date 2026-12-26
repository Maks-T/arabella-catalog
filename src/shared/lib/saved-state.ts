import type { StoreApi } from 'zustand';

import { STORAGE_KEY } from '@/shared/config';

type Saved = Record<string, unknown>;

/** Имя поля в хранилище или имя вместе с преобразованием старого формата */
type Field<V> = string | { key: string; read: (saved: unknown) => V; write: (value: V) => unknown };
type Fields<S> = { [K in keyof S]?: Field<S[K]> };

interface Entry {
  restore: (saved: Saved) => void;
  collect: () => Saved;
}

const entries: Entry[] = [];
let saved: Saved = {};
let restoring = false;

export function snapshotState(): Saved {
  const state = { ...saved };
  for (const entry of entries) Object.assign(state, entry.collect());
  return state;
}

function save() {
  if (restoring) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshotState()));
  } catch {
    // Хранилище может быть закрыто настройками браузера
  }
}

/**
 * Поля разных сторов лежат в браузере одним объектом, как в первой версии страницы:
 * спецификации, которые уже собраны, должны открываться и дальше.
 */
export function persistFields<S extends object>(store: StoreApi<S>, fields: Fields<S>) {
  const names = Object.keys(fields) as (keyof S)[];
  const fieldOf = (name: keyof S) => fields[name] as Field<unknown>;

  entries.push({
    restore(state) {
      const patch: Partial<S> = {};
      for (const name of names) {
        const field = fieldOf(name);
        const value = state[typeof field === 'string' ? field : field.key];
        if (value === undefined) continue;
        patch[name] = (typeof field === 'string' ? value : field.read(value)) as S[keyof S];
      }
      store.setState(patch);
    },
    collect() {
      const state = store.getState();
      return Object.fromEntries(
        names.map((name) => {
          const field = fieldOf(name);
          return typeof field === 'string'
            ? [field, state[name]]
            : [field.key, field.write(state[name])];
        })
      );
    },
  });

  store.subscribe((state, previous) => {
    if (names.some((name) => state[name] !== previous[name])) save();
  });
}

/** Читает сохранённое и раскладывает по сторам. override: состояние до обновления страницы */
export function restoreState(override?: unknown) {
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Saved;
  } catch {
    saved = {};
  }
  if (override && typeof override === 'object') saved = { ...saved, ...override };
  restoring = true;
  for (const entry of entries) entry.restore(saved);
  restoring = false;
}
