import type { Catalog } from '@/entities/catalog';
import { type CurrentKit, readyShowerOf, typeById } from '@/entities/shower';
import { type Drawing, openDrawings } from '@/features/view-drawings';

/** Чертежи или картинки всех проектов типа, начиная с текущего */
export function openTypeDrawings(
  catalog: Catalog,
  typeId: number,
  current: CurrentKit,
  image: 'drawing' | 'photo'
) {
  const kits = typeById(catalog, typeId)!.kits.filter(({ id }) => {
    const { im } = catalog.byId[id];
    return im[image] ?? im.photo;
  });
  const drawings = kits.map((kit): Drawing => {
    const part = catalog.byId[kit.id];
    return {
      part,
      image: part.im[image] ? image : 'photo',
      title: readyShowerOf(catalog, kit)?.title ?? '',
    };
  });
  openDrawings(
    drawings,
    kits.findIndex(({ id }) => id === current.id)
  );
}

/** Чертежи всех готовых душевых. Артикул открывает проект в этом разделе */
export function openAllDrawings({ showers, byId }: Catalog) {
  openDrawings(
    showers
      .filter(({ source, kit_id }) => source === 'kit' && kit_id && byId[kit_id].im.drawing)
      .map(({ id, kit_id, title }) => ({
        part: byId[kit_id!],
        image: 'drawing',
        title,
        hash: id,
      }))
  );
}
