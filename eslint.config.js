import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import perfectionist from 'eslint-plugin-perfectionist';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { strictRules } from './config/eslint/strict-rules.js';

const files = ['src/**/*.{ts,tsx}'];

export default defineConfig([
  globalIgnores(['dist', 'node_modules', 'public', 'parser', 'models-3d', 'data']),
  { files, extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked] },
  {
    files,
    plugins: { perfectionist, unicorn, sonarjs },
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: strictRules,
  },
  { files, extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite] },
  {
    files,
    rules: { 'react-refresh/only-export-components': ['error', { allowConstantExport: true }] },
  },
  eslintConfigPrettier,
]);
