// Куда модель попадает в каталоге «Сантехника»: раздел, установка, форма, ракурс и смена цвета металла
const USUAL = [0.75, 0.5, 1];
const row = (category, mount, shape, options = {}) => ({ category, mount, shape, photo: USUAL, colored: true, ...options });
const white = { colored: false };

export const META = {
  'stoyka-kruglaya': row('shower', 'wall', 'round'),
  'stoyka-kvadratnaya': row('shower', 'wall', 'square'),
  termostat: row('shower', 'wall'),
  smesitel: row('shower', 'wall'),
  'smesitel-vstroennyy': row('shower', 'builtin', 'round'),
  'verhniy-dush-nastennyy': row('shower', 'wall', 'round'),
  'verhniy-dush-potolochnyy': row('shower', 'ceiling', 'square', { photo: [0.7, -0.35, 1] }),
  'leyka-na-shtange': row('shower', 'wall', 'round'),
  'trap-lineynyy': row('drain', 'builtin', 'square'),
  'trap-tochechnyy': row('drain', 'builtin', 'square'),
  poddon: row('drain', 'floor', 'square'),
  'vanna-ovalnaya': row('bath', 'floor', 'round', white),
  'vanna-pryamougolnaya': row('bath', 'floor', 'square', white),
  'vanna-pristennaya': row('bath', 'floor', 'round', white),
  'unitaz-podvesnoy': row('toilet', 'wall'),
  'unitaz-pristavnoy': row('toilet', 'floor', undefined, white),
  'unitaz-s-bachkom': row('toilet', 'floor', undefined, white),
  'rakovina-nakladnaya-kruglaya': row('sink', 'top', 'round', white),
  'rakovina-nakladnaya-pryamougolnaya': row('sink', 'top', 'square', white),
  'rakovina-podvesnaya': row('sink', 'wall', 'square'),
  'rakovina-napolnaya': row('sink', 'floor', 'round', white),
  'smesitel-rakoviny': row('sink', 'top'),
  'smesitel-rakoviny-vysokiy': row('sink', 'top'),
  polka: row('accessory', 'wall', 'square'),
  'polka-uglovaya': row('accessory', 'wall'),
  kryuchok: row('accessory', 'wall', 'round'),
  polotentsederzhatel: row('accessory', 'wall'),
};
