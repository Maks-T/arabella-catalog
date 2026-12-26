import type { LucideIcon } from 'lucide-react';

import { useSpecification } from '@/entities/specification';
import {
  FIXTURES_HASH,
  FixtureSearch,
  fixturesHash,
  useFixtureFilter,
} from '@/features/filter-fixtures';
import { GLASSES_HASH, glassesHash, useGlassFilter } from '@/features/filter-glasses';
import { partsHash, SearchInput, usePartFilter } from '@/features/filter-parts';
import { APP_TITLE } from '@/shared/config';

import s from './header.module.css';

export interface NavLink {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Показывать рядом число строк спецификации */
  counter?: boolean;
}

/** Шапка. На телефоне разделы стоят внизу экрана, под большим пальцем */
export function Header({ links, current }: { links: readonly NavLink[]; current: string }) {
  const count = useSpecification((state) => state.lines.length);
  // Каталоги открываются с теми же фильтрами, с какими их оставили
  const catalogLinks: Partial<Record<string, string>> = {
    catalog: usePartFilter(partsHash),
    [GLASSES_HASH]: useGlassFilter(glassesHash),
    [FIXTURES_HASH]: useFixtureFilter(fixturesHash),
  };
  const Search = current === FIXTURES_HASH ? FixtureSearch : SearchInput;
  return (
    <header className={s.header}>
      <div className={s.inner}>
        <h1>{APP_TITLE}</h1>
        <nav aria-label="Разделы">
          {links.map(({ id, title, icon: Icon, counter }) => (
            <a
              key={id}
              href={`#${catalogLinks[id] ?? id}`}
              aria-current={id === current ? 'page' : undefined}
            >
              <Icon size={22} aria-hidden="true" />
              {title}
              {counter && count > 0 && <span className={s.count}>{count}</span>}
            </a>
          ))}
        </nav>
        <Search className={s.search} />
      </div>
    </header>
  );
}
