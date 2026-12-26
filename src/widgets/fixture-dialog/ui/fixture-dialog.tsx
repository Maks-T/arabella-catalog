import { Download, Maximize2, Minimize2 } from 'lucide-react';
import { Fragment, useMemo, useRef, useState } from 'react';

import { type PartModel, useCatalog } from '@/entities/catalog';
import {
  CATEGORIES,
  chooseFixtureFinish,
  closeFixture,
  type Fixture,
  FIXTURE_MOUNTS,
  fixtureFinish,
  labelOf,
  modelUrl,
  useFixtures,
} from '@/entities/fixture';
import { useFixtureFilter } from '@/features/filter-fixtures';
import { ModelViewer, type ModelViewerHandle } from '@/features/view-model';
import { loadBinary } from '@/shared/api';
import { saveErrorMessage, saveFile } from '@/shared/lib/download';
import { cx } from '@/shared/lib/format';
import {
  Button,
  ColorSwitch,
  Dialog,
  DialogFooter,
  DialogHeader,
  IconButton,
  Muted,
  showToast,
} from '@/shared/ui';

import s from './fixture-dialog.module.css';

const toModel = (fixture: Fixture): PartModel => ({
  file: fixture.id,
  url: modelUrl(fixture),
  k: 0,
  photo: fixture.photo,
  dims: [],
  est: [],
});

const facts = (fixture: Fixture) => [
  ['Размеры', fixture.size],
  ['Габарит', `${fixture.box.join(' × ')} мм, ширина × высота × глубина`],
  ['Установка', labelOf(FIXTURE_MOUNTS, fixture.mount)],
  ['Точка привязки', fixture.origin],
  ['Файл модели', `GLB, ${fixture.kb} КБ`],
];

async function downloadModel(fixture: Fixture) {
  try {
    await saveFile(`${fixture.id}.glb`, await loadBinary(modelUrl(fixture)));
  } catch (error) {
    const message = saveErrorMessage(error, 'Не удалось скачать модель');
    if (message) showToast(message);
  }
}

function FixtureView({
  fixture,
  big,
  onBigChange,
}: {
  fixture: Fixture;
  big: boolean;
  onBigChange: (big: boolean) => void;
}) {
  const { finishes } = useCatalog();
  const preferred = useFixtureFilter((state) => state.finish);
  const finish = useFixtures(({ chosen }) => fixtureFinish(fixture, chosen, preferred));
  const model = useMemo(() => toModel(fixture), [fixture]);
  const viewer = useRef<ModelViewerHandle>(null);

  return (
    <figure className={cx(s.media, big && s.big)}>
      <IconButton
        className={s.expand}
        icon={big ? Minimize2 : Maximize2}
        label={big ? 'Свернуть' : 'На весь экран'}
        onClick={() => onBigChange(!big)}
      />
      <ModelViewer
        model={model}
        finish={finish}
        hidden={false}
        areaClassName={s.area}
        handle={viewer}
      >
        {fixture.finishes.length > 0 && (
          <ColorSwitch
            colors={fixture.finishes.map((id) => [id, ...finishes[id]])}
            value={finish}
            onChange={(id) => chooseFixtureFinish(fixture.id, id)}
          />
        )}
      </ModelViewer>
    </figure>
  );
}

function FixtureCardDialog({ fixture }: { fixture: Fixture }) {
  const [big, setBig] = useState(false);
  return (
    <Dialog
      onClose={closeFixture}
      onEscapeKeyDown={(event) => {
        // Esc сначала сворачивает модель
        if (!big) return;
        event.preventDefault();
        setBig(false);
      }}
    >
      <DialogHeader title={fixture.name}>
        <Muted>
          {[labelOf(CATEGORIES, fixture.category), fixture.brand, fixture.sku]
            .filter(Boolean)
            .join(', ')}
        </Muted>
      </DialogHeader>
      <div className={s.body}>
        <FixtureView fixture={fixture} big={big} onBigChange={setBig} />
        <div>
          <dl className={s.facts}>
            {facts(fixture).map(([label, value]) => (
              <Fragment key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </Fragment>
            ))}
          </dl>
          {!fixture.brand && (
            <Muted small className={s.note}>
              Типовая модель, а не товар бренда. Перед заказом сверьте размеры с выбранным товаром.
            </Muted>
          )}
        </div>
      </div>
      <DialogFooter>
        <Button variant="primary" icon={Download} onClick={() => void downloadModel(fixture)}>
          Скачать 3D-модель
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function FixtureDialog() {
  const fixture = useFixtures(({ fixtures, openId }) => fixtures.find(({ id }) => id === openId));
  return fixture && <FixtureCardDialog key={fixture.id} fixture={fixture} />;
}
