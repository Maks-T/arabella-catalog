import { Maximize2, Minimize2 } from 'lucide-react';
import type { RefObject } from 'react';

import { type Part, useCatalog } from '@/entities/catalog';
import {
  PICTURE_TITLES,
  type PictureKind,
  switchableFinishes,
  usePartFinish,
} from '@/entities/part';
import { useDrawingUrl } from '@/features/view-drawings';
import { ModelViewer, type ModelViewerHandle } from '@/features/view-model';
import type { Sprite as SpriteData } from '@/shared/api';
import { cx } from '@/shared/lib/format';
import { Button, ColorSwitch, IconButton, Segmented, Sprite } from '@/shared/ui';

import { glassCutout } from '../lib/glass-cutout';

import { PartGallery } from './part-gallery';

import s from './part-media.module.css';

export type MediaTab = '3d' | 'cutout' | 'photo';

function CutoutView({ sprite, sku }: { sprite: SpriteData; sku: string }) {
  const { url } = useDrawingUrl(sprite);
  const alt = `Вырез в стекле под ${sku}`;
  return (
    <div className={cx(s.cutout, s.area)}>
      {url ? <img src={url} alt={alt} /> : <Sprite sprite={sprite} maxHeight={420} alt={alt} />}
    </div>
  );
}

interface FinishSwitchProps {
  part: Part;
  finishes: string[];
  onChoose: (finish: string) => void;
}

function FinishSwitch({ part, finishes, onChoose }: FinishSwitchProps) {
  const names = useCatalog().finishes;
  const current = usePartFinish(part);
  return (
    <ColorSwitch
      colors={finishes.map((finish) => [finish, ...names[finish]])}
      value={current}
      onChange={onChoose}
    />
  );
}

interface PictureSwitchProps {
  pictures: PictureKind[];
  current?: PictureKind;
  onChange: (picture: PictureKind) => void;
}

const PictureSwitch = ({ pictures, current, onChange }: PictureSwitchProps) => (
  <div className={s.pictures}>
    {pictures.map((kind) => (
      <Button key={kind} aria-pressed={kind === current} onClick={() => onChange(kind)}>
        {PICTURE_TITLES[kind]}
      </Button>
    ))}
  </div>
);

function mediaTabs(hasModel: boolean, hasCutout: boolean) {
  const photo = ['photo', 'Фото'] as const;
  const cutout = hasCutout ? [['cutout', 'Стекло'] as const] : [];
  return hasModel ? [['3d', '3D'] as const, ...cutout, photo] : [photo, ...cutout];
}

interface PartMediaProps {
  part: Part;
  tab: MediaTab;
  onTabChange: (tab: MediaTab) => void;
  pictures: PictureKind[];
  picture?: PictureKind;
  onPictureChange: (picture: PictureKind) => void;
  onPictureStep: (step: 1 | -1) => void;
  /** Цвет металла на 3D-модели */
  modelFinish: string;
  onFinishChoose: (finish: string) => void;
  big: boolean;
  onBigChange: (big: boolean) => void;
  viewer: RefObject<ModelViewerHandle | null>;
}

/** Левая часть карточки: 3D, чертёж стекла и картинки */
export function PartMedia(props: PartMediaProps) {
  const { part, tab, pictures, picture, big, onBigChange } = props;
  const catalog = useCatalog();
  const model = catalog.models[part.id];
  const cutout = glassCutout(part);
  const finishes = switchableFinishes(catalog, part);

  return (
    <figure className={cx(s.media, big && s.big)}>
      <div className={s.head}>
        <Segmented
          label="Что показать"
          options={mediaTabs(!!model, !!cutout)}
          value={tab}
          onChange={props.onTabChange}
        />
        <IconButton
          icon={big ? Minimize2 : Maximize2}
          label={big ? 'Свернуть' : 'На весь экран'}
          onClick={() => onBigChange(!big)}
        />
      </div>
      {tab === 'cutout' && cutout && <CutoutView sprite={cutout} sku={part.sku} />}
      {tab === 'photo' && (
        <>
          <PartGallery
            className={s.area}
            part={part}
            pictures={pictures}
            current={picture}
            onStep={props.onPictureStep}
          />
          {pictures.length > 1 && (
            <PictureSwitch pictures={pictures} current={picture} onChange={props.onPictureChange} />
          )}
        </>
      )}
      {model && (
        <ModelViewer
          model={model}
          finish={props.modelFinish}
          hidden={tab !== '3d'}
          areaClassName={s.area}
          handle={props.viewer}
        >
          {finishes.length > 0 && tab !== 'cutout' && (
            <FinishSwitch part={part} finishes={finishes} onChoose={props.onFinishChoose} />
          )}
        </ModelViewer>
      )}
    </figure>
  );
}
