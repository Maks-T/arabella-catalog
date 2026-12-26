import { Check } from 'lucide-react';

import { ColorDot } from '@/shared/ui';

import { glassPicture, thicknessText } from '../lib/glasses';
import { openGlass } from '../model/open-glass';
import type { Glass } from '../model/types';

import s from './glass-card.module.css';

/** Плитка стекла. Картинка без фона лежит прямо на плитке */
export const GlassCard = ({ glass, selected }: { glass: Glass; selected: boolean }) => (
  <button type="button" className={s.card} onClick={() => openGlass(glass.id)}>
    <span className={s.photo}>
      <img src={glassPicture(glass)} alt="" width={477} height={720} loading="lazy" />
      {selected && (
        <span className={s.selected}>
          <Check size={14} aria-hidden="true" />В душевой
        </span>
      )}
    </span>
    <span className={s.name}>{glass.name}</span>
    <span className={s.thickness}>
      <ColorDot color={glass.color} />
      {thicknessText(glass)}
    </span>
  </button>
);
