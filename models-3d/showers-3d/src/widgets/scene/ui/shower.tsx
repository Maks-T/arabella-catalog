import { Edges } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { type ReactNode, useEffect, useRef } from 'react';
import * as THREE from 'three';

import { useConfig } from '@/entities/configuration';
import { type PanelPlan, PRESET, type RunPlan } from '@/entities/construction';
import { type StepId, useWizard } from '@/entities/wizard';

import { HINGE_FIT } from '../config/models';
import {
  type MetalMaterials,
  sealMaterial,
  useGlassMaterial,
  useMetalMaterials,
} from '../lib/materials';
import { type Parts, usePlan } from '../lib/use-plan';

import { ExtrudedProfile } from './extruded-profile';
import {
  Handle,
  HingeBody,
  HingeWallPlate,
  RodGlassClamp,
  RodTube,
  RodWallFlange,
  SlideRoller,
  SlideTrack,
} from './hardware';
import { Model } from './model';

const GlassEdges = ({ glass }: { glass: THREE.MeshPhysicalMaterial }) => (
  <Edges color={glass.attenuationColor} transparent opacity={0.48} />
);
const rad = THREE.MathUtils.degToRad;

/** Клик по части открывает её шаг; перетаскивание камеры кликом не считается */
function usePick(step: StepId) {
  const goTo = useWizard((s) => s.goTo);
  const sent = useWizard((s) => s.sent);
  if (sent) return {};
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > 4) return;
      e.stopPropagation();
      goTo(step);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      document.body.style.cursor = '';
    },
  };
}

/** Плавно ведёт 0..1 к открытому положению и отдаёт значение в apply */
function useOpen(apply: (v: number) => void) {
  const target = useConfig((s) => s.doorOpen) ? 1 : 0;
  const v = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [target, invalidate]);
  useFrame((_, dt) => {
    const diff = target - v.current;
    if (Math.abs(diff) < 0.001) {
      if (v.current !== target) apply((v.current = target));
      return;
    }
    v.current += diff * Math.min(1, dt * 7);
    apply(v.current);
    invalidate();
  });
}

interface Ctx {
  parts: Parts;
  metal: MetalMaterials;
}

function Pane({
  w,
  h,
  x,
  y,
  z = 0,
  ctx,
}: {
  w: number;
  h: number;
  x: number;
  y: number;
  z?: number;
  ctx: Ctx;
}) {
  const pick = usePick('door');
  const glass = useGlassMaterial(ctx.parts.glass, w);
  return (
    <mesh material={glass} position={[x, y, z]} {...pick}>
      <boxGeometry args={[w, h, ctx.parts.glass]} />
      <GlassEdges glass={glass} />
    </mesh>
  );
}

function look(ctx: Ctx) {
  return { material: ctx.metal.base, face: ctx.metal.spun, glass: ctx.parts.glass };
}

function DoorHandle({ ctx }: { ctx: Ctx }) {
  const l = look(ctx);
  const { handle } = ctx.parts;
  return (
    <Model
      url={handle.url}
      {...l}
      fallback={<Handle {...l} kind={handle.kind} length={handle.length} />}
    />
  );
}

/** Распашная створка. Базовый вид: петли справа, стекло влево; слева — зеркально */
function Swing({
  p,
  bottom,
  height,
  ctx,
}: {
  p: PanelPlan;
  bottom: number;
  height: number;
  ctx: Ctx;
}) {
  const ref = useRef<THREE.Group>(null);
  const pick = usePick('hardware');
  const l = look(ctx);
  const w = p.x1 - p.x0;
  const atEnd = p.hinge === 'end';
  const hinge = p.hingeOnWall ? ctx.parts.hingeWall : ctx.parts.hinge;
  const fit = (p.hingeOnWall && HINGE_FIT[hinge?.split('/').pop() ?? '']) || {
    glass: -0.002,
    wall: 0.003,
  };
  /** Насколько ось отходит от стены по сравнению с прежней петлёй */
  const shift = fit.wall - 0.003;
  const free = -w - 0.002 + shift;
  useOpen((v) => {
    if (ref.current) ref.current.rotation.y = rad(PRESET.door.openAngle) * v;
  });

  const edge = PRESET.door.hingeOffset / 1000;
  const ys = ctx.parts.hinges > 2 ? [edge, height / 2, height - edge] : [edge, height - edge];

  return (
    <group
      position={[atEnd ? p.x1 - shift : p.x0 + shift, bottom, 0]}
      scale={[atEnd ? 1 : -1, 1, 1]}
    >
      {ys.map((y) => (
        <group key={y} position={[0, y, 0]} {...pick}>
          {p.hingeOnWall ? (
            <Model url={hinge} node="wall" {...l} fallback={<HingeWallPlate {...l} />} />
          ) : (
            <group scale={[-1, 1, 1]}>
              <Model url={hinge} node="glass" {...l} fallback={<HingeBody {...l} />} />
            </group>
          )}
        </group>
      ))}
      <group ref={ref}>
        <Pane w={fit.glass - free} h={height} x={(fit.glass + free) / 2} y={height / 2} ctx={ctx} />
        <mesh material={sealMaterial} position={[free - 0.001, height / 2, 0]}>
          <boxGeometry args={[0.004, height, 0.012]} />
        </mesh>
        <group {...pick}>
          {ys.map((y) => (
            <group key={y} position={[0, y, 0]}>
              <Model url={hinge} node="door" {...l} fallback={<HingeBody {...l} />} />
            </group>
          ))}
          <group position={[free + 0.072, PRESET.door.handleHeight / 1000 - bottom, 0]}>
            <DoorHandle ctx={ctx} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** Раздвижная створка перед неподвижным стеклом, едет по направляющей */
function Slide({
  p,
  bottom,
  height,
  ctx,
}: {
  p: PanelPlan;
  bottom: number;
  height: number;
  ctx: Ctx;
}) {
  const ref = useRef<THREE.Group>(null);
  const pick = usePick('hardware');
  const l = look(ctx);
  const w = p.x1 - p.x0;
  const dir = p.slide ?? 1;
  useOpen((v) => {
    if (ref.current) ref.current.position.x = dir * (w - 0.12) * v;
  });
  const handleX = dir < 0 ? w / 2 - 0.07 : -w / 2 + 0.07;

  return (
    <group position={[(p.x0 + p.x1) / 2, bottom, PRESET.slide.offset / 1000]}>
      <group ref={ref}>
        <Pane w={w} h={height} x={0} y={height / 2} ctx={ctx} />
        <group {...pick}>
          {[-w / 2 + 0.1, w / 2 - 0.1].map((x) => (
            <group key={x} position={[x, height + 0.012, 0]}>
              <SlideRoller {...l} />
            </group>
          ))}
          <group position={[handleX, PRESET.door.handleHeight / 1000 - bottom, 0]}>
            <DoorHandle ctx={ctx} />
          </group>
        </group>
      </group>
    </group>
  );
}

/** Складная дверь: створки цепочкой от стены, открываются гармошкой */
function Fold({
  leaves,
  bottom,
  height,
  ctx,
}: {
  leaves: PanelPlan[];
  bottom: number;
  height: number;
  ctx: Ctx;
}) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const l = look(ctx);
  const pick = usePick('hardware');
  useOpen((v) => {
    const a = rad(PRESET.fold.openAngle) * v;
    refs.current.forEach((g, i) => {
      if (g) g.rotation.y = i === 0 ? -a : i % 2 ? 2 * a : -2 * a;
    });
  });
  const gap = PRESET.gaps.between / 1000;

  const leaf = (i: number): ReactNode => {
    if (i >= leaves.length) return null;
    const w = leaves[i].x1 - leaves[i].x0;
    const last = i === leaves.length - 1;
    return (
      <group
        ref={(g) => {
          refs.current[i] = g;
        }}
        position={[i === 0 ? leaves[0].x0 : leaves[i - 1].x1 - leaves[i - 1].x0 + gap, 0, 0]}
      >
        <Pane w={w} h={height} x={w / 2} y={height / 2} ctx={ctx} />
        <group {...pick}>
          {[0.2, height - 0.2].map((y) => (
            <group key={y} position={[0, y, 0]} scale={[-1, 1, 1]}>
              {i === 0 ? <HingeWallPlate {...l} /> : <HingeBody {...l} />}
            </group>
          ))}
          {last && (
            <group position={[w - 0.07, PRESET.door.handleHeight / 1000 - bottom, 0]}>
              <DoorHandle ctx={ctx} />
            </group>
          )}
        </group>
        {leaf(i + 1)}
      </group>
    );
  };

  return <group position={[0, bottom, 0]}>{leaf(0)}</group>;
}

function Run({
  run,
  bottom,
  height,
  ctx,
}: {
  run: RunPlan;
  bottom: number;
  height: number;
  ctx: Ctx;
}) {
  const pick = usePick('hardware');
  const l = look(ctx);
  const folds = run.panels.filter((p) => p.kind === 'fold');
  const slides = run.panels.some((p) => p.kind === 'slide');
  const last = run.panels.length - 1;

  return (
    <group position={[run.x, 0, run.z]} rotation={[0, run.angle, 0]}>
      {run.panels.map((p, i) => {
        if (p.kind === 'swing')
          return <Swing key={i} p={p} bottom={bottom} height={height} ctx={ctx} />;
        if (p.kind === 'slide')
          return <Slide key={i} p={p} bottom={bottom} height={height} ctx={ctx} />;
        if (p.kind !== 'fixed') return null;
        return (
          <group key={i}>
            <Pane
              w={p.x1 - p.x0}
              h={height}
              x={(p.x0 + p.x1) / 2}
              y={bottom + height / 2}
              ctx={ctx}
            />
            <group {...pick}>
              {i === 0 && run.wallStart && (
                <ExtrudedProfile
                  sku="A-S-100"
                  material={l.material}
                  x={0}
                  bottom={bottom}
                  height={height}
                  side={1}
                />
              )}
              {i === last && run.wallEnd && (
                <ExtrudedProfile
                  sku="A-S-100"
                  material={l.material}
                  x={run.length}
                  bottom={bottom}
                  height={height}
                  side={-1}
                />
              )}
            </group>
          </group>
        );
      })}
      {folds.length > 0 && <Fold leaves={folds} bottom={bottom} height={height} ctx={ctx} />}
      {slides && (
        <group
          position={[run.length / 2, bottom + height + 0.03, PRESET.slide.offset / 2000]}
          {...pick}
        >
          <SlideTrack {...l} length={run.length} />
        </group>
      )}
    </group>
  );
}

export function Shower() {
  const parts = usePlan();
  const ctx: Ctx = { parts, metal: useMetalMaterials() };
  const pick = usePick('hardware');
  const l = look(ctx);
  const { plan } = parts;

  return (
    <group>
      {plan.runs.map((run, i) => (
        <Run key={i} run={run} bottom={plan.bottom} height={plan.height} ctx={ctx} />
      ))}
      {plan.rods.map((rod) => {
        const rodRun = plan.runs[rod.run];
        return (
          <group
            key={`${rod.run}-${rod.at}`}
            position={[rodRun.x, 0, rodRun.z]}
            rotation={[0, rodRun.angle, 0]}
            {...pick}
          >
            <group position={[rod.at, plan.bottom + plan.height - 0.05 - (rod.drop ?? 0), 0]}>
              <group rotation={[0, rod.angle ?? 0, 0]}>
                <RodTube {...l} depth={rod.length} profile={parts.rodProfile} />
              </group>
              <Model url={parts.rod} node="glass" {...l} fallback={<RodGlassClamp {...l} />} />
              <group
                rotation={[0, rod.wallAngle ?? 0, 0]}
                position={[
                  -Math.sin(rod.angle ?? 0) * rod.length,
                  0,
                  -Math.cos(rod.angle ?? 0) * rod.length,
                ]}
              >
                <Model url={parts.rod} node="wall" {...l} fallback={<RodWallFlange {...l} />} />
              </group>
            </group>
          </group>
        );
      })}
    </group>
  );
}
