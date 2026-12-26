import { FINISH_CURVES } from '../config/finish-curves';
import { finishFilterId } from '../lib/use-tint';

const LUMINANCE = '.3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0';

/** Фильтры SVG для картинок деталей, нужны на странице один раз */
export function FinishFilters() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      {Object.entries(FINISH_CURVES).map(([finish, [r, g, b]]) => (
        <filter key={finish} id={finishFilterId(finish)} colorInterpolationFilters="sRGB">
          <feColorMatrix values={LUMINANCE} />
          <feComponentTransfer>
            <feFuncR type="table" tableValues={r.join(' ')} />
            <feFuncG type="table" tableValues={g.join(' ')} />
            <feFuncB type="table" tableValues={b.join(' ')} />
          </feComponentTransfer>
        </filter>
      ))}
    </svg>
  );
}
