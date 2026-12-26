import { Box } from 'lucide-react';
import { useState } from 'react';

import { type Part, useCatalog } from '@/entities/catalog';
import { saveErrorMessage, saveFile } from '@/shared/lib/download';
import type { ZipFile } from '@/shared/lib/zip';
import { Button, showToast } from '@/shared/ui';

import { buildDataset } from '../lib/build-dataset';

interface DatasetButtonProps {
  part: Part;
  /** Снимает виды открытой 3D-модели */
  takeSnapshots?: () => Promise<ZipFile[]>;
  /** Пока архив собирается, карточку нельзя закрыть: съёмка идёт на её сцене */
  onBusyChange: (busy: boolean) => void;
}

export function DatasetButton({ part, takeSnapshots, onBusyChange }: DatasetButtonProps) {
  const catalog = useCatalog();
  const [busy, setBusy] = useState(false);

  const updateBusy = (value: boolean) => {
    setBusy(value);
    onBusyChange(value);
  };

  const run = async () => {
    updateBusy(true);
    try {
      const zip = await buildDataset(part, catalog, takeSnapshots);
      await saveFile(`${part.id}-3d-dataset.zip`, new Blob([zip], { type: 'application/zip' }));
      showToast('Архив готов');
    } catch (error) {
      const message = saveErrorMessage(error, 'Не удалось собрать архив. Попробуйте ещё раз.');
      if (message) showToast(message);
    } finally {
      updateBusy(false);
    }
  };

  return (
    <Button icon={Box} disabled={busy} onClick={() => void run()}>
      {busy ? 'Собираю архив' : 'Датасет для 3D-модели'}
    </Button>
  );
}
