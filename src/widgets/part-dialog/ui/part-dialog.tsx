import { PencilRuler } from 'lucide-react';
import { type KeyboardEvent, useRef, useState } from 'react';

import { addExtra } from '@/entities/assembly';
import {
  codeOfFinish,
  finishOfCode,
  isWholeShower,
  type Part,
  useCatalog,
} from '@/entities/catalog';
import {
  chooseFinish,
  closePart,
  partPictures,
  type PictureKind,
  switchableFinishes,
  useFinishChoice,
  useOpenPart,
  usePartFinish,
} from '@/entities/part';
import { addLine } from '@/entities/specification';
import { DatasetButton } from '@/features/export-dataset';
import type { ModelViewerHandle } from '@/features/view-model';
import { cx } from '@/shared/lib/format';
import {
  Actions,
  Button,
  Dialog,
  DialogFooter,
  DialogHeader,
  Select,
  showToast,
  Sprite,
  Warning,
} from '@/shared/ui';

import { glassCutout } from '../lib/glass-cutout';

import { PartDetails, PartFacts } from './part-details';
import { type MediaTab, PartMedia } from './part-media';

import s from './part-dialog.module.css';

/** Код покрытия, картинка и цвет модели меняются вместе */
function usePartLook(part: Part) {
  const catalog = useCatalog();
  const finish = usePartFinish(part);
  const chosen = useFinishChoice((state) => state[part.id]);
  const switchable = switchableFinishes(catalog, part);
  const pictures = partPictures(catalog, part);
  // «На камне» и «Студия» сняты в одном цвете: если цвет сменили, показываем картинку, которая красится
  const recolored = !!chosen && switchable.length > 0 && finish !== 'chrome';

  const [picture, setPicture] = useState<PictureKind | undefined>(recolored ? 'a' : pictures[0]);
  const [code, setCode] = useState(() => {
    const matching =
      chosen || switchable.length ? codeOfFinish(catalog.finishCodes, part, finish) : '';
    return matching || (part.finishes?.[0] ?? '');
  });

  const selectFinish = (next: string) => {
    chooseFinish(part.id, next);
    if (finishOfCode(catalog.finishCodes, code) !== next) {
      setCode(codeOfFinish(catalog.finishCodes, part, next) || code);
    }
    setPicture('a');
  };
  const selectCode = (next: string) => {
    setCode(next);
    const nextFinish = finishOfCode(catalog.finishCodes, next);
    if (nextFinish && switchable.includes(nextFinish)) chooseFinish(part.id, nextFinish);
  };
  const stepPicture = (step: 1 | -1) => {
    if (pictures.length < 2 || !picture) return;
    const index = pictures.indexOf(picture) + step;
    setPicture(pictures[(index + pictures.length) % pictures.length]);
  };

  return {
    code,
    selectCode,
    selectFinish,
    pictures,
    picture,
    setPicture,
    stepPicture,
    modelFinish: finishOfCode(catalog.finishCodes, code) ?? 'chrome',
  };
}

function AddFooter({
  part: { id, sku, name, finishes = [] },
  code,
  onCodeChange,
}: {
  part: Part;
  code: string;
  onCodeChange: (code: string) => void;
}) {
  return (
    <DialogFooter>
      {finishes.length > 0 && (
        <Select
          className={s.code}
          aria-label="Покрытие"
          options={finishes.map((item) => [item, item])}
          value={code}
          onChange={onCodeChange}
        />
      )}
      <Button
        variant="primary"
        onClick={() => {
          addLine({ id, sku, name, code, qty: 1 });
          showToast(`${sku} в спецификации`);
        }}
      >
        Добавить в спецификацию
      </Button>
    </DialogFooter>
  );
}

interface PartActionsProps {
  part: Part;
  takeSnapshots: () => ReturnType<ModelViewerHandle['snapshots']>;
  onBusyChange: (busy: boolean) => void;
}

function PartActions({ part, ...dataset }: PartActionsProps) {
  if (isWholeShower(part)) return null;
  return (
    <Actions>
      <Button
        icon={PencilRuler}
        onClick={() => {
          addExtra(part.id);
          showToast(`${part.sku} добавлен в конструктор`);
        }}
      >
        В конструктор
      </Button>
      <DatasetButton part={part} {...dataset} />
    </Actions>
  );
}

const SIDES = { left: 'левая', right: 'правая' };

function PartCardDialog({ part }: { part: Part }) {
  const model = useCatalog().models[part.id];
  const viewer = useRef<ModelViewerHandle>(null);
  const [tab, setTab] = useState<MediaTab>(model ? '3d' : 'photo');
  const [big, setBig] = useState(false);
  const [busy, setBusy] = useState(false);
  const look = usePartLook(part);
  const hasMedia = !!model || !!glassCutout(part);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key] as 1 | -1 | undefined;
    const inField = (event.target as Element).closest('input, select');
    if (!step || !hasMedia || tab !== 'photo' || inField) return;
    event.preventDefault();
    look.stepPicture(step);
  };

  return (
    <Dialog
      inert={busy}
      onClose={closePart}
      onKeyDown={onKeyDown}
      onEscapeKeyDown={(event) => {
        // Esc сначала сворачивает картинку, а во время сборки архива не закрывает карточку
        if (busy || big) event.preventDefault();
        if (big) setBig(false);
      }}
      onInteractOutside={(event) => {
        if (busy) event.preventDefault();
      }}
    >
      <DialogHeader
        titleClassName={s.title}
        title={
          <>
            {part.sku}
            {part.side && `, ${SIDES[part.side]}`}
          </>
        }
      >
        <p>
          {part.name}
          {part.name_note && `. ${part.name_note}`}
        </p>
      </DialogHeader>
      <div className={cx(s.body, hasMedia && s.withMedia)}>
        {hasMedia ? (
          <PartMedia
            part={part}
            tab={tab}
            onTabChange={setTab}
            pictures={look.pictures}
            picture={look.picture}
            onPictureChange={look.setPicture}
            onPictureStep={look.stepPicture}
            modelFinish={look.modelFinish}
            onFinishChoose={look.selectFinish}
            big={big}
            onBigChange={setBig}
            viewer={viewer}
          />
        ) : (
          <figure className={s.photo}>
            <Sprite sprite={part.im.photo} maxHeight={300} alt={`Фото ${part.sku}`} />
          </figure>
        )}
        <div>
          <PartFacts part={part} />
          {part.notes?.map((note) => (
            <div key={note} className={s.notes}>
              <Warning>{note}</Warning>
            </div>
          ))}
          <PartActions
            part={part}
            takeSnapshots={async () => (await viewer.current?.snapshots()) ?? []}
            onBusyChange={setBusy}
          />
        </div>
        <PartDetails part={part} />
      </div>
      <AddFooter part={part} code={look.code} onCodeChange={look.selectCode} />
    </Dialog>
  );
}

/** Карточка детали. Каждое открытие начинается с чистого состояния */
export function PartDialog() {
  const { byId } = useCatalog();
  const { id, count } = useOpenPart();
  const part = id && byId[id];
  return part && <PartCardDialog key={count} part={part} />;
}
