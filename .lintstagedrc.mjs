export default {
  'src/**/*.{ts,tsx}': [
    'eslint --fix --no-warn-ignored',
    'prettier --write',
    'vitest related --run --passWithNoTests',
  ],
  '*.{js,mjs,json,css,md,html,yml,yaml}': ['prettier --write'],
};
