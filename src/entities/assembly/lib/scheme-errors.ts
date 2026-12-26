import type { Panel, Scheme } from '../model/types';

/** С этой стороны стекло ни на чём не держится: свободный край или соседняя дверь */
const isLoose = (atEdge: boolean, edge: Scheme['left'], neighbour?: Panel) =>
  atEdge ? edge !== 'wall' : neighbour?.kind === 'door';

function fixedErrors({ panels, left, right }: Scheme, i: number) {
  const looseLeft = isLoose(i === 0, left, panels[i - 1]);
  const looseRight = isLoose(i === panels.length - 1, right, panels[i + 1]);
  return looseLeft && looseRight
    ? [`Стекло ${i + 1}: неподвижному стеклу не к чему крепиться.`]
    : [];
}

function doorErrors({ panels, left, right }: Scheme, i: number) {
  const errors: string[] = [];
  const onLeft = panels[i].hinges === 'left';
  const atEdge = i === (onLeft ? 0 : panels.length - 1);
  if (atEdge && (onLeft ? left : right) !== 'wall') {
    errors.push(`Дверь ${i + 1}: петли на свободном краю, перенесите их на другую сторону.`);
  }
  if (panels[onLeft ? i - 1 : i + 1]?.kind === 'door') {
    errors.push(
      `Дверь ${i + 1}: петли крепятся к соседней двери. Так бывает только у гармошки, проверьте схему.`
    );
  }
  return errors;
}

/** Ошибки сборки своей схемы */
export const schemeErrors = (scheme: Scheme): string[] =>
  scheme.panels.flatMap((panel, i) => [
    ...(Number(panel.width) > 0 ? [] : [`Стекло ${i + 1}: укажите ширину.`]),
    ...(panel.kind === 'fixed' ? fixedErrors(scheme, i) : doorErrors(scheme, i)),
  ]);
