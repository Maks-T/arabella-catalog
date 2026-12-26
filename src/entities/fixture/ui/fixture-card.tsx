import type { ReactNode } from 'react';

import { Frame } from '@/shared/ui';

import { pictureUrl } from '../api/load-fixtures';
import { openFixture } from '../model/fixture-store';
import type { Fixture } from '../model/types';

import s from './fixture-card.module.css';

/** Плитка сантехники: открывает карточку с 3D */
export const FixtureCard = ({
  fixture,
  finish,
  children,
}: {
  fixture: Fixture;
  finish: string;
  children?: ReactNode;
}) => (
  <button type="button" className={s.card} onClick={() => openFixture(fixture.id)}>
    <Frame className={s.photo}>
      <img src={pictureUrl(fixture, finish)} alt="" width={480} height={400} loading="lazy" />
    </Frame>
    <span className={s.text}>
      <span className={s.name}>{fixture.name}</span>
      <span className={s.size}>{fixture.size}</span>
      {children}
    </span>
  </button>
);
