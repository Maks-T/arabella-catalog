import { useCatalogStore } from '@/entities/catalog';

import s from './loading-page.module.css';

export function LoadingPage() {
  const { status, progress } = useCatalogStore();
  return (
    <div>
      <p>
        {status === 'error'
          ? 'Не удалось загрузить каталог. Обновите страницу.'
          : 'Загружаю каталог'}
      </p>
      <div className={s.bar}>
        <i style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
