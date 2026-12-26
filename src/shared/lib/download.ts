// В артефакте Claude файлы сохраняет сама платформа, в обычном браузере работает ссылка
const claudeDownloads = window.claude?.use?.('downloads').catch(() => null);

/** Ошибка платформы с кодом: отказ пользователя, занятое окно и другие */
const codeOf = (error: unknown) =>
  error && typeof error === 'object' && 'code' in error ? String(error.code) : '';

export async function saveFile(filename: string, data: BlobPart) {
  if (claudeDownloads) {
    const downloads = await claudeDownloads;
    if (!downloads) throw Object.assign(new Error('unavailable'), { code: 'unavailable' });
    await downloads.save({ filename, data });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data]));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Текст для пользователя или null, если он сам отменил сохранение */
export function saveErrorMessage(error: unknown, fallback: string) {
  const code = codeOf(error);
  if (code === 'declined') return null;
  if (code === 'rate_limited') return 'Окно сохранения уже открыто';
  if (code) return 'Здесь файл не сохранить. Откройте страницу в браузере.';
  console.error(error);
  return fallback;
}
