import { useMemo } from 'react';

import { useShowerData } from '@/entities/catalog';
import { useConfig } from '@/entities/configuration';
import { planShower } from '@/entities/construction';
import { clampMeasures } from '@/entities/shape';
import { useOptions } from '@/features/estimate';
import { crossbarsFor, hingeCount } from '@calculation/shower';

import rods from '../config/rods.json';
import { GLASS } from '../ui/hardware';

import { handleKind, modelUrl } from './models';

/** План душевой по выбору пользователя и детали фурнитуры с их моделями */
export function usePlan() {
  const data = useShowerData();
  const o = useOptions();
  const c = useConfig();

  return useMemo(() => {
    const m = clampMeasures(c, data.limits);
    const rod = o.crossbarType !== 'none' && crossbarsFor(data, o).length > 0;
    const plan = planShower({
      form: o.form,
      door: o.door,
      partitions: o.partitions,
      a: m.width,
      b: m.b,
      c: m.c,
      height: m.height,
      rod,
    });
    const swings = plan.runs.flatMap((r) => r.panels).filter((p) => p.kind === 'swing').length;
    const handle = data.handles.find((h) => h.id === o.handleId);
    const kind = handleKind(handle);
    const hinge = data.openSystem.hinge.find((h) => h.id === o.hingeId);
    const crossbar = data.crossbar.crossbar.find((r) => r.id === o.crossbarId);

    return {
      plan,
      glass: parseFloat(o.thickness) / 1000 || GLASS,
      /** Петель на одну распашную створку */
      hinges: swings ? Math.max(2, Math.round(hingeCount(o.form, o.door, o.height) / swings)) : 0,
      handle: {
        kind,
        length: kind === 'holder' ? 0.6 : 0.3,
        url: modelUrl(handle, `handle.${kind}`),
      },
      hinge: modelUrl(hinge, 'hinge'),
      /** Петля между стеной и дверью: у неё своя модель и посадка */
      hingeWall: modelUrl(hinge, 'hinge.wall'),
      rod: modelUrl(crossbar, `rod.${o.crossbarType}`),
      /** Сечение трубы штанги, м */
      rodProfile: rods[o.crossbarType as keyof typeof rods] ?? rods.round,
    };
  }, [c, data, o]);
}

export type Parts = ReturnType<typeof usePlan>;
