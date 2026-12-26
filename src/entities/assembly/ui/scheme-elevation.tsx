import { MARGIN, schemeGeometry } from '../lib/scheme-geometry';
import type { Scheme } from '../model/types';

const ACCENT = '#2b5fc8';
const METAL = '#5b6472';
const WALL = '#8791a0';
const INK = '#1d2330';
const FONT = 'IBM Plex Sans,Arial';

type PlacedPanel = ReturnType<typeof schemeGeometry>['panels'][number];

/** Стекло с шириной. У двери пунктир сходится к петлям */
function PanelView({ panel, height }: { panel: PlacedPanel; height: number }) {
  const { top } = MARGIN;
  const isDoor = panel.kind === 'door';
  const x = panel.x + 5;
  const width = panel.width - 10;
  const [hingeX, openX] = panel.hinges === 'left' ? [x, x + width] : [x + width, x];
  return (
    <>
      <rect
        x={x}
        y={top}
        width={width}
        height={height}
        fill={isDoor ? '#cfe0fb' : '#e9eef5'}
        stroke={ACCENT}
        strokeWidth={isDoor ? 9 : 6}
      />
      {isDoor && (
        <path
          d={`M${openX} ${top}L${hingeX} ${top + height / 2}L${openX} ${top + height}`}
          fill="none"
          stroke={ACCENT}
          strokeWidth="5"
          strokeDasharray="34 22"
        />
      )}
      <text
        x={panel.x + panel.width / 2}
        y={top + height + 185}
        fontSize="82"
        textAnchor="middle"
        fill={INK}
        fontFamily={FONT}
      >
        {Math.round(panel.width)}
      </text>
    </>
  );
}

function CornerView({ x, height, angle }: { x: number; height: number; angle: number }) {
  const { top } = MARGIN;
  return (
    <>
      <path
        d={`M${x} ${top - 60}V${top + height + 50}`}
        stroke={INK}
        strokeWidth="9"
        strokeDasharray="50 18 12 18"
      />
      <text
        x={x}
        y={top - 72}
        fontSize="78"
        textAnchor="middle"
        fill={INK}
        fontWeight="600"
        fontFamily={FONT}
      >
        {angle}°
      </text>
    </>
  );
}

const Wall = ({ x, height }: { x: number; height: number }) => (
  <rect
    x={x}
    y={MARGIN.top - 90}
    width="70"
    height={height + 90}
    fill="url(#scheme-wall)"
    stroke={WALL}
    strokeWidth="5"
  />
);

/** Развёртка своей схемы, вид снаружи */
export function SchemeElevation({ scheme, height }: { scheme: Scheme; height: string }) {
  const view = schemeGeometry(scheme, height);
  const bottom = MARGIN.top + view.height;
  const fixed = scheme.rod && view.panels.find((panel) => panel.kind === 'fixed');
  const rodY = MARGIN.top - 70;

  return (
    <svg
      viewBox={`0 0 ${view.viewWidth} ${view.viewHeight}`}
      role="img"
      aria-label="Развёртка своей схемы, вид снаружи"
    >
      <defs>
        <pattern
          id="scheme-wall"
          width="36"
          height="36"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <path d="M0 0V36" stroke="#aeb6c1" strokeWidth="9" />
        </pattern>
      </defs>
      <path d={`M20 ${bottom + 8}H${view.viewWidth - 20}`} stroke={WALL} strokeWidth="7" />
      {scheme.left === 'wall' && <Wall x={MARGIN.side - 74} height={view.height} />}
      {scheme.right === 'wall' && <Wall x={view.end + 4} height={view.height} />}
      {fixed && (
        <path
          d={`M${fixed.x} ${rodY}H${fixed.x + fixed.width}M${fixed.x + fixed.width * 0.97} ${rodY}V${MARGIN.top + 30}`}
          stroke={METAL}
          strokeWidth="20"
        />
      )}
      {view.panels.map((panel, i) => {
        const angle = scheme.angles[i] || 180;
        const hasCorner = i < view.panels.length - 1 && angle !== 180;
        return (
          <g key={panel.x}>
            <PanelView panel={panel} height={view.height} />
            {hasCorner && (
              <CornerView x={panel.x + panel.width} height={view.height} angle={angle} />
            )}
          </g>
        );
      })}
    </svg>
  );
}
