import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@': src('./src') } },
  test: { include: ['src/**/*.test.ts'] },
});
