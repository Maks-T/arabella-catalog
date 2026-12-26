import { Maximize2 } from 'lucide-react';
import { Fragment } from 'react';

import { type KitForm, type Part, type PartImage, useCatalog } from '@/entities/catalog';
import { closePart, PartLink } from '@/entities/part';
import { FORM_TITLES, rememberKit, setShowerPicture, typeById } from '@/entities/shower';
import { IMAGE_TITLES, openDrawings, partDrawings } from '@/features/view-drawings';
import { navigate } from '@/shared/lib/hash-route';
import { IconButton, LinkButton, Muted, Sprite } from '@/shared/ui';

import { partFacts } from '../lib/facts';
import { glassCutout } from '../lib/glass-cutout';

import s from './part-details.module.css';

export function PartFacts({ part }: { part: Part }) {
  return (
    <dl className={s.facts}>
      {partFacts(useCatalog(), part).map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

function DrawingFigure({ part, image }: { part: Part; image: PartImage }) {
  const open = () => {
    const drawings = partDrawings(part);
    openDrawings(
      drawings,
      drawings.findIndex((drawing) => drawing.image === image)
    );
  };
  return (
    <figure className={s.drawing}>
      <figcaption>
        <span>{IMAGE_TITLES[image]}</span>
        <IconButton icon={Maximize2} label="На весь экран" onClick={open} />
      </figcaption>
      <div className={s.sheet} onClick={open}>
        <Sprite
          sprite={part.im[image]}
          maxHeight={image === 'drawing' ? 420 : 300}
          alt={`${IMAGE_TITLES[image]} ${part.sku}`}
        />
      </div>
    </figure>
  );
}

function PartDrawings({ part }: { part: Part }) {
  // Вырез с верным чертежом уже показан вкладкой «Стекло»
  const images = (['drawing', 'cutout', 'profiles'] as const).filter(
    (image) => part.im[image] && !(image === 'cutout' && glassCutout(part))
  );
  if (!images.length) return null;
  return (
    <div className={`${s.full} ${s.drawings}`}>
      {images.map((image) => (
        <DrawingFigure key={image} part={part} image={image} />
      ))}
    </div>
  );
}

function SizeTable({ rows }: { rows: NonNullable<Part['size_table']> }) {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return (
    <div className={`${s.full} ${s.scroll}`}>
      <h3>Размеры, мм</h3>
      <table className={s.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={Object.values(row).join()}>
              {columns.map((column) => (
                <td key={column}>{row[column]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Configuration = NonNullable<Part['kit']>['configurations'][number];

const KitContents = ({ form, components }: Configuration) => (
  <div className={s.full}>
    <h3>{FORM_TITLES[form]}: состав</h3>
    <table className={s.table}>
      <tbody>
        {components.map(({ name, sku, qty, item_id }) => (
          <tr key={`${name}${sku}`}>
            <td>{name}</td>
            <td>{item_id ? <PartLink part={{ id: item_id, sku: sku ?? '' }} /> : sku}</td>
            <td>{qty ? `${qty}\u00A0шт.` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

function KitLinks({ title, ids }: { title: string; ids?: string[] }) {
  const { byId } = useCatalog();
  if (!ids?.length) return null;
  return (
    <div className={s.full}>
      <h3>{title}</h3>
      <div className={s.related}>
        {ids.map((id, i) => (
          <Fragment key={id}>
            {i > 0 && ', '}
            <PartLink part={byId[id]} />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** Типы душевых, где показан этот комплект */
function TypeLinks({ part }: { part: Part }) {
  const catalog = useCatalog();
  const types = part.kit?.types ?? [];
  if (!types.length) return null;

  const open = (typeId: number) => {
    rememberKit(typeId, part.id);
    setShowerPicture('drawing');
    closePart();
    navigate(`shower-${typeId}`);
  };
  return (
    <div className={s.full}>
      <h3>Открыть в разделе «Душевые»</h3>
      <div className={s.related}>
        {types.map(({ id, match }) => (
          <div key={id}>
            <LinkButton onClick={() => open(id)}>{typeById(catalog, id)?.title}</LinkButton>
            {match !== 'same' && (
              <Muted as="span" small>
                {' '}
                (похожая схема)
              </Muted>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const OtherPhotos = ({ part }: { part: Part }) => (
  <div className={s.full}>
    <h3>{part.kit ? 'Детали комплекта' : 'Другие фото'}</h3>
    <div className={s.photos}>
      {part.ex.map(([label, sprite], i) => (
        <figure key={`${label}-${i}`}>
          <Sprite sprite={sprite} maxHeight={90} alt={label ?? undefined} />
          {label}
        </figure>
      ))}
    </div>
  </div>
);

/** Нижняя часть карточки: чертежи, размеры, состав и связи */
export function PartDetails({ part }: { part: Part }) {
  const { kit, size_table, description } = part;
  return (
    <>
      <PartDrawings part={part} />
      {!!size_table?.length && <SizeTable rows={size_table} />}
      {kit?.configurations.map((configuration) => (
        <KitContents key={configuration.form satisfies KitForm} {...configuration} />
      ))}
      <KitLinks title="Входит в комплекты" ids={part.in_kits} />
      <KitLinks title="Исполнения серии" ids={kit?.variants} />
      <TypeLinks part={part} />
      {part.ex.length > 0 && <OtherPhotos part={part} />}
      {!!description?.length && (
        <details className={s.full}>
          <summary>Текст из каталога</summary>
          <p className={s.description}>{description.join('\n')}</p>
        </details>
      )}
    </>
  );
}
