import { Images, Info, Maximize2, PencilRuler } from 'lucide-react';
import type { Ref } from 'react';

import { useCatalog } from '@/entities/catalog';
import { doorWeight, useConfiguration } from '@/entities/configuration';
import { openPart } from '@/entities/part';
import {
  checkKit,
  kitLimitsText,
  readyShowerOf,
  selectKit,
  setShowerPicture,
  type ShowerPicture,
  type TileItem,
  Tiles,
  typeById,
  TypeScheme,
  useCurrentKit,
  useShower,
} from '@/entities/shower';
import { ParametersForm } from '@/features/edit-parameters';
import { IMAGE_TITLES } from '@/features/view-drawings';
import { hasSlidingView, SlidingViewer } from '@/features/view-shower';
import { cx, plural } from '@/shared/lib/format';
import { currentHash, navigate, writeHash } from '@/shared/lib/hash-route';
import {
  Actions,
  Button,
  IconButton,
  Muted,
  Notes,
  PageHeading,
  Segmented,
  Stage,
  Workspace,
} from '@/shared/ui';

import { addKitToSpecification } from '../lib/add-kit';
import { openAllDrawings, openTypeDrawings } from '../lib/drawings';

import { KitChips } from './kit-chips';
import { KitParts } from './kit-parts';
import { KitPicture } from './kit-picture';

import s from './showers-page.module.css';

const PICTURES: [ShowerPicture, string][] = [
  ['drawing', 'Чертёж'],
  ['photo', 'Картинка'],
  ['plan', 'Схема типа'],
  ['3d', '3D'],
];

function TypeTiles() {
  const { types } = useCatalog();
  const typeId = useShower((state) => state.typeId);
  const sorted = [...types].sort((a, b) => Number(!a.kits.length) - Number(!b.kits.length));
  const items = sorted.map((type): TileItem => {
    const count = type.kits.length;
    return {
      id: type.id,
      title: type.title,
      note: count ? plural(count, 'проект', 'проекта', 'проектов') : 'Нет в PDF',
      picture: (height) => <TypeScheme type={type} height={height} />,
      disabled: !count,
      onSelect: () => navigate(`shower-${type.id}`),
    };
  });
  return <Tiles items={items} current={typeId} />;
}

function KitStage() {
  const catalog = useCatalog();
  const { typeId, picture: wanted } = useShower();
  const kit = useCurrentKit();
  const type = typeById(catalog, typeId)!;
  const { sku, im } = kit.part;

  const pictures = PICTURES.filter(([id]) => {
    if (id === '3d') return hasSlidingView(kit);
    return id === 'plan' || im[id];
  });
  const picture = pictures.some(([id]) => id === wanted)
    ? (wanted as ShowerPicture)
    : pictures[0][0];
  const isSheet = picture === 'drawing' || picture === 'photo';
  const openFull = () =>
    openTypeDrawings(catalog, typeId, kit, wanted === 'photo' ? 'photo' : 'drawing');

  return (
    <Stage
      areaClassName={cx(picture === '3d' && s.scene)}
      bar={
        <>
          <Segmented
            label="Что показать"
            options={pictures}
            value={picture}
            onChange={setShowerPicture}
          />
          {isSheet && <IconButton icon={Maximize2} label="На весь экран" onClick={openFull} />}
        </>
      }
    >
      {picture === '3d' ? (
        <SlidingViewer kit={kit} />
      ) : (
        <KitPicture
          key={isSheet ? `${picture}-${kit.id}` : `plan-${type.id}`}
          sprite={isSheet ? im[picture]! : type.sp}
          alt={isSheet ? `${IMAGE_TITLES[picture]} ${sku}` : `Схема и план: ${type.title}`}
          vector={isSheet}
          onOpen={isSheet ? openFull : undefined}
        />
      )}
    </Stage>
  );
}

function KitSide() {
  const catalog = useCatalog();
  const config = useConfiguration();
  const type = typeById(
    catalog,
    useShower((state) => state.typeId)
  )!;
  const kit = useCurrentKit();
  const { part, form, match, note } = kit;
  const title = readyShowerOf(catalog, kit)?.title ?? part.name;
  const weight = doorWeight(config, config.doorWidth);

  return (
    <>
      <h2>{type.title}</h2>
      <Muted className={s.note}>
        {match === 'same' ? 'Та же схема' : 'Похожая схема'}. {note}
      </Muted>
      <KitStage />
      <Muted className={s.note}>
        {part.sku}. {title}, {kitLimitsText(part, form)}.
      </Muted>
      <ParametersForm />
      <Notes
        notes={checkKit(catalog, kit, config)}
        okText={`Створка около ${weight.toFixed(0)} кг.`}
      />
    </>
  );
}

/** «Душевые»: тип, а внутри него только проекты из PDF */
export function ShowersPage({ workspaceRef }: { workspaceRef: Ref<HTMLDivElement> }) {
  const catalog = useCatalog();
  const config = useConfiguration();
  const typeId = useShower((state) => state.typeId);
  const kit = useCurrentKit();

  const select = (kitId: string) => {
    selectKit(catalog, kitId);
    // Адрес прежнего проекта больше не верен
    if (currentHash().startsWith('kit-')) writeHash(`shower-${typeId}`, 'replace');
  };

  return (
    <section>
      <PageHeading
        title="Проекты душевых из PDF"
        hint="Выберите тип. Серых типов в брошюре нет, их можно собрать в конструкторе."
        action={
          <Button icon={Images} onClick={() => openAllDrawings(catalog)}>
            Все чертежи
          </Button>
        }
      />
      <TypeTiles />
      <Workspace ref={workspaceRef} side={<KitSide />}>
        <KitChips kits={typeById(catalog, typeId)!.kits} currentId={kit.id} onSelect={select} />
        <KitParts kit={kit} />
        <Actions>
          <Button
            variant="primary"
            onClick={() => addKitToSpecification(catalog, config, typeId, kit)}
          >
            Добавить в спецификацию{kit.qty > 1 && ` × ${kit.qty}`}
          </Button>
          <Button icon={Info} onClick={() => openPart(kit.id)}>
            Карточка проекта
          </Button>
          <Button icon={PencilRuler} onClick={() => navigate(`builder-${typeId}`)}>
            Собрать такой тип в конструкторе
          </Button>
        </Actions>
      </Workspace>
    </section>
  );
}
