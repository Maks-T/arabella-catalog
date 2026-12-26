export async function request(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response;
}

export const getJson = async <T>(url: string) => (await (await request(url)).json()) as T;

/** JSON с ходом загрузки: onProgress получает число принятых байт */
export async function getJsonWithProgress<T>(url: string, onProgress: (bytes: number) => void) {
  const response = await request(url);
  if (!response.body) return (await response.json()) as T;
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(received);
  }
  return JSON.parse(await new Blob(chunks).text()) as T;
}
