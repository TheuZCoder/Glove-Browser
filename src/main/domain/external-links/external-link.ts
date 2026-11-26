/** Endereços maiores que isso não são links de verdade: ninguém clica num assim. */
const MAX_LINK_LENGTH = 8192;

/**
 * O link http(s) que outro aplicativo (e-mail, chat, PDF) passou ao abrir o Glove, ou `null`
 * (FEAT-058). Opções (`--algo`) e outros esquemas, como `file:` e `javascript:`, ficam de fora.
 * Vale o último: o sistema põe o link depois das opções.
 */
export function externalLinkOf(argv: readonly string[]): string | null {
  for (let index = argv.length - 1; index >= 0; index -= 1) {
    const value = argv[index]?.trim() ?? '';
    if (value.startsWith('-') || value.length > MAX_LINK_LENGTH || !URL.canParse(value)) continue;
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  }
  return null;
}
