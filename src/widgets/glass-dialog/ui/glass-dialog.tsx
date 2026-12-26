import { useState } from 'react';

import { useConfiguration } from '@/entities/configuration';
import {
  closeGlass,
  type Glass,
  glassById,
  glassPicture,
  hasThickness,
  useOpenGlass,
} from '@/entities/glass';
import { navigate } from '@/shared/lib/hash-route';
import { Button, Dialog, DialogFooter, DialogHeader, Muted, Segmented } from '@/shared/ui';

import s from './glass-dialog.module.css';

const DEFAULT_THICKNESS = '8';

function GlassCardDialog({ glass }: { glass: Glass }) {
  const current = useConfiguration((state) => state.glass);
  const [thickness, setThickness] = useState(
    hasThickness(glass, current) ? current : DEFAULT_THICKNESS
  );

  const apply = () => {
    useConfiguration.setState({ glassType: glass.id, glass: thickness });
    closeGlass();
    navigate('builder');
  };

  return (
    <Dialog onClose={closeGlass}>
      <DialogHeader title={glass.name} />
      <div className={s.body}>
        <img src={glassPicture(glass)} alt={glass.name} width={477} height={720} />
        <div>
          <h3>Толщина</h3>
          <Segmented
            label="Толщина стекла"
            options={glass.thickness.map((mm) => [String(mm), `${mm} мм`] as const)}
            value={thickness}
            onChange={setThickness}
          />
          <Muted small className={s.note}>
            Вид и толщина появятся в 3D-виде душевой и в спецификации.
          </Muted>
        </div>
      </div>
      <DialogFooter>
        <Button variant="primary" onClick={apply}>
          Поставить в душевую
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function GlassDialog() {
  const id = useOpenGlass((state) => state.id);
  return id && <GlassCardDialog key={id} glass={glassById(id)} />;
}
