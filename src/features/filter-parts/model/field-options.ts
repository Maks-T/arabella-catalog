type FieldOption = readonly [value: string, label: string];

export const GLASS: FieldOption[] = ['6', '8', '10', '12'].map((mm) => [mm, `${mm} мм`]);

export const MOUNTS: FieldOption[] = [
  ['glass-wall', 'Стекло-стена'],
  ['glass-glass', 'Стекло-стекло'],
  ['glass-glass-glass', 'Три стекла'],
];

export const ANGLES: FieldOption[] = ['90', '135', '180'].map((angle) => [angle, `${angle}°`]);

export const MODELS = [
  ['with', 'Есть 3D-модель'],
  ['without', 'Без 3D-модели'],
] as const;
