type Listener = () => void;

/** Параметры после «?»: #catalog?finish=black,chrome&glass=8 */
export type RouteParams = Record<string, readonly string[]>;

const listeners = new Set<Listener>();

const fullHash = () => location.hash.slice(1);

/** Адрес без параметров */
export const currentHash = () => fullHash().split('?')[0];

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    // Адрес набран руками и кодирован неверно
    return text;
  }
};

export function parseParams(text: string): RouteParams {
  const params: Record<string, string[]> = {};
  for (const pair of text.split('&')) {
    const [name, value] = pair.split('=');
    if (name && value) params[name] = value.split(',').filter(Boolean).map(decode);
  }
  return params;
}

export const currentParams = () => parseParams(fullHash().split('?')[1] ?? '');

/** Пустые параметры в адрес не попадают */
export function formatHash(path: string, params: RouteParams) {
  const query = Object.entries(params)
    .filter(([, values]) => values.length)
    .map(([name, values]) => `${name}=${values.map(encodeURIComponent).join(',')}`)
    .join('&');
  return query ? `${path}?${query}` : path;
}

const notify = () => {
  for (const listener of listeners) listener();
};

/** Переход по хешу. Повторный переход на тот же адрес тоже срабатывает */
export function navigate(hash: string) {
  if (fullHash() === hash) notify();
  else location.hash = hash;
}

/** Меняет адрес без перехода. push: кнопка «Назад» вернёт прежний адрес */
export function writeHash(hash: string, mode: 'push' | 'replace') {
  if (fullHash() === hash) return;
  const method = mode === 'push' ? 'pushState' : 'replaceState';
  history[method](null, '', `#${hash}`);
}

export function onNavigate(listener: Listener) {
  if (!listeners.size) window.addEventListener('hashchange', notify);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('hashchange', notify);
  };
}
