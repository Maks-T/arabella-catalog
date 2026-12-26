import { type ReactNode, useState } from 'react';

import { type Part, partSummary, useCatalog } from '@/entities/catalog/@x/part';
import { Frame, Sku, Sprite } from '@/shared/ui';

import { openPart } from '../model/open-part';

import { FlipArrow } from './arrow';
import { FinishDots } from './finish-dots';
import { PartFace } from './part-face';

import s from './part-card.module.css';

const CardText = ({ part, children }: { part: Part; children?: ReactNode }) => (
  <span className={s.text}>
    <Sku className={s.sku}>{part.sku}</Sku>
    <span className={s.name}>{part.name}</span>
    <span className={s.summary}>{partSummary(part)}</span>
    {children}
  </span>
);

/** Плитка каталога: открывает карточку, листает картинки, меняет цвет */
export function PartCard({ part }: { part: Part }) {
  const model = useCatalog().models[part.id];
  const [fromPdf, setFromPdf] = useState(false);

  return (
    <button type="button" className={s.card} onClick={() => openPart(part.id)}>
      <PartFace part={part} fromPdf={fromPdf} className={s.photo}>
        {model?.pic && part.th && (
          <FlipArrow className={s.flip} onFlip={() => setFromPdf(!fromPdf)} />
        )}
      </PartFace>
      <CardText part={part}>
        <FinishDots part={part} onChoose={() => setFromPdf(false)} />
      </CardText>
      {model && <span className={s.badge}>3D</span>}
    </button>
  );
}

/** Плитка для выбора детали: фото из PDF и действие по щелчку */
export function PartOption({
  part,
  photoClassName,
  onSelect,
  children,
}: {
  part: Part;
  photoClassName?: string;
  onSelect: () => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" className={s.card} onClick={onSelect}>
      <Frame className={`${s.photo} ${photoClassName ?? ''}`}>
        <Sprite sprite={part.th} maxHeight={126} alt={`Фото ${part.sku}`} />
      </Frame>
      <CardText part={part}>{children}</CardText>
    </button>
  );
}
