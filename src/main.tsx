import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { restoreState, snapshotState } from '@/shared/lib/saved-state';

import { App } from './app/App';
import { startCatalog } from './app/model/start';

import './app/styles/global.css';

/** saved: состояние страницы, если её обновили, не закрывая */
function start(saved?: unknown) {
  restoreState(saved);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
  void startCatalog();
}

const hot = window.claude?.hot;
hot?.snapshot?.(snapshotState);
if (hot?.ready) hot.ready(start);
else start(hot?.data);
