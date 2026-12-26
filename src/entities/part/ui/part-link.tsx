import type { ReactNode } from 'react';

import type { Part } from '@/entities/catalog/@x/part';
import { LinkButton, Sku } from '@/shared/ui';

import { openPart } from '../model/open-part';

/** Артикул, который открывает карточку детали */
export function PartLink({
  part,
  children,
}: {
  part: Pick<Part, 'id' | 'sku'>;
  children?: ReactNode;
}) {
  return (
    <LinkButton onClick={() => openPart(part.id)}>
      <Sku>{part.sku}</Sku>
      {children}
    </LinkButton>
  );
}
