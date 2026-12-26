import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

const countOf = (file: string, read: (data: never) => unknown[]) =>
  read(JSON.parse(readFileSync(path(file), 'utf8')) as never).length;

/** Служебные файлы сборки */
function deployFiles(): Plugin {
  return {
    name: 'deploy-files',
    apply: 'build',
    generateBundle() {
      // GitHub Pages отдаёт файлы как есть, без Jekyll
      this.emitFile({ type: 'asset', fileName: '.nojekyll', source: '' });
      // По этому файлу scripts/deploy.sh узнаёт свою ветку и не перезаписывает чужую
      const info = {
        app: 'arabella-catalog',
        items: countOf('public/items.json', (items: unknown[]) => items),
        types: countOf('public/ui.json', (ui: { types: unknown[] }) => ui.types),
      };
      this.emitFile({
        type: 'asset',
        fileName: 'catalog-build.json',
        source: `${JSON.stringify(info, null, 2)}\n`,
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), deployFiles()],
  resolve: { alias: { '@': path('./src') } },
  server: { port: 4173 },
  // exceljs и three грузятся отдельно и только по действию пользователя
  build: { chunkSizeWarningLimit: 1000 },
});
