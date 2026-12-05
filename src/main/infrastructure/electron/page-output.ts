import { webContents, type WebContents } from 'electron';

/** A parte da página que imprimir e salvar usam; um teste troca por uma falsa. */
export type OutputPage = Pick<WebContents, 'print' | 'downloadURL' | 'getURL' | 'isDestroyed'>;

/**
 * Ctrl+P (FEAT-091): o diálogo de impressão do sistema, que já tem "Salvar como PDF" (Microsoft
 * Print to PDF no Windows, "Imprimir em arquivo" no Linux). Nada fica aberto depois.
 */
export function printPage(page: OutputPage): void {
  if (!page.isDestroyed()) page.print({});
}

/**
 * Ctrl+S (FEAT-091): baixa a página pelo gerenciador de downloads, com a mesma pergunta de onde
 * salvar (FEAT-016). Só páginas da web; as internas do Glove não têm o que salvar.
 */
export function savePage(page: OutputPage): void {
  if (page.isDestroyed()) return;
  const url = page.getURL();
  if (/^https?:\/\//i.test(url)) page.downloadURL(url);
}

/** A página da aba ativa pelo id do conteúdo; `null` na nova guia ou na aba suspensa. */
export function outputPageOf(contentsId: number | null): WebContents | null {
  return contentsId === null ? null : (webContents.fromId(contentsId) ?? null);
}
