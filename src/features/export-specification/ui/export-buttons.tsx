import { Download } from 'lucide-react';
import { useState } from 'react';

import { useCatalog } from '@/entities/catalog';
import { useSpecification } from '@/entities/specification';
import { saveErrorMessage, saveFile } from '@/shared/lib/download';
import { Button, showToast } from '@/shared/ui';

import { createDocument, fileName, type SpecificationDocument } from '../lib/document';
import { createExcel } from '../lib/excel';
import { createPdf } from '../lib/pdf';

function ExportButton({
  title,
  extension,
  create,
}: {
  title: string;
  extension: string;
  create: (doc: SpecificationDocument) => Promise<BlobPart>;
}) {
  const catalog = useCatalog();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const specification = useSpecification.getState();
      const file = await create(createDocument(catalog, specification));
      await saveFile(`${fileName(specification.project.name)}.${extension}`, file);
    } catch (error) {
      const message = saveErrorMessage(error, 'Не удалось собрать файл. Попробуйте ещё раз.');
      if (message) showToast(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="primary" icon={Download} disabled={busy} onClick={() => void run()}>
      {busy ? 'Готовлю файл' : title}
    </Button>
  );
}

export const ExportButtons = () => (
  <>
    <ExportButton title="Скачать Excel" extension="xlsx" create={createExcel} />
    <ExportButton title="Скачать PDF" extension="pdf" create={createPdf} />
  </>
);
