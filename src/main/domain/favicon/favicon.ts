import { siteOf } from '../blocker/site';

/** Maior ícone aceito como veio, sem reduzir (SVG e ICO fora do Windows): vai em cada foto da aba. */
export const MAX_RAW_FAVICON_BYTES = 8 * 1024;

/** Maior arquivo baixado; acima disso o ícone é ignorado e a aba fica com o globo. */
export const MAX_FAVICON_DOWNLOAD_BYTES = 256 * 1024;

/** Maior ícone `data:` aceito direto da página (texto do endereço). */
const MAX_DATA_URL_LENGTH = Math.ceil((MAX_RAW_FAVICON_BYTES * 4) / 3) + 64;

const DATA_IMAGE = /^data:image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon|svg\+xml)[;,]/i;

/**
 * Qual ícone pedir para a aba (FEAT-089). Só do mesmo site da página, para o ícone não ser mais
 * um pedido a terceiros; sem um assim, o `/favicon.ico` do próprio endereço. Um ícone embutido
 * (`data:image/...`) pequeno vale direto. `null` fora de http(s).
 */
export function faviconCandidate(candidates: readonly string[], pageUrl: string): string | null {
  const site = siteOf(pageUrl);
  if (site === null) return null;
  for (const candidate of candidates) {
    if (DATA_IMAGE.test(candidate)) {
      if (candidate.length <= MAX_DATA_URL_LENGTH) return candidate;
      continue;
    }
    if (siteOf(candidate) === site) return candidate;
  }
  return `${new URL(pageUrl).origin}/favicon.ico`;
}

/** O ícone já é a imagem: não há nada a baixar. */
export function isEmbeddedFavicon(candidate: string): boolean {
  return candidate.startsWith('data:');
}
