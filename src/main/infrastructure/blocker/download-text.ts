import { MAX_CUSTOM_LIST_BYTES } from '../../domain/blocker/custom-filters';

const DOWNLOAD_TIMEOUT_MS = 30_000;

/**
 * Baixa uma lista personalizada (FEAT-032). Recusa status de erro e listas acima do limite, lendo
 * aos pedaços para não pôr na memória um arquivo enorme. Sem cookies nem cabeçalhos do usuário.
 */
export async function downloadText(
  url: string,
  fetchImpl: typeof fetch = fetch,
  maxBytes = MAX_CUSTOM_LIST_BYTES,
): Promise<string> {
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    credentials: 'omit',
    redirect: 'follow',
  });
  if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
  if (!response.url.startsWith('https://')) throw new Error('Redirecionou para fora do HTTPS.');
  const reader = (response.body as ReadableStream<Uint8Array> | null)?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error('Lista grande demais.');
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
