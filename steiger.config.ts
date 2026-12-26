import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    // Слайсы с одним потребителем пока оставляем отдельными: второй каталог возьмёт их себе
    files: ['./src/entities/**', './src/features/**', './src/widgets/**'],
    rules: {
      'fsd/insignificant-slice': 'off',
    },
  },
]);
