import type { ConnectionPurpose } from '../../../contracts/connections';
import { DANGER_LISTS_HOST } from '../dangerous-sites/danger-sources';

/** Quem fez o pedido no processo principal: o `fetch` do Node ou a sessão do `electron-updater`. */
export type ConnectionSource = 'node' | 'updater';

/** Repositório público das listas embutidas (ADR-0005). */
const FILTER_LISTS_HOST = 'raw.githubusercontent.com';

/** Releases do Glove e os servidores para onde o GitHub redireciona os arquivos (FEAT-027). */
const RELEASE_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);
const RELEASE_PATH = /^\/TheuZCoder\/Glove-Browser\//i;

/**
 * Diz para que serviu um pedido do navegador, conferindo com a tabela do ADR-0005. O que não
 * cabe em nenhuma linha é `unexpected`, e a página mostra em destaque.
 */
export function connectionPurpose(
  url: string,
  source: ConnectionSource,
  customLists: readonly string[],
): ConnectionPurpose {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'unexpected';
  }
  if (parsed.protocol !== 'https:') return 'unexpected';
  if (source === 'updater') return isRelease(parsed) ? 'update' : 'unexpected';
  if (customLists.includes(url)) return 'custom-list';
  if (parsed.hostname === FILTER_LISTS_HOST || parsed.hostname === DANGER_LISTS_HOST) {
    return 'filter-lists';
  }
  return 'unexpected';
}

function isRelease({ hostname, pathname }: URL): boolean {
  if (!RELEASE_HOSTS.has(hostname)) return false;
  // Os arquivos redirecionados não levam o caminho do repositório; o feed sim.
  return hostname.endsWith('githubusercontent.com') || RELEASE_PATH.test(pathname);
}

/** Origem e caminho do endereço, sem consulta nem fragmento; o texto cru se não for URL. */
export function connectionDestination(url: string): string {
  try {
    const { origin, pathname } = new URL(url);
    return origin === 'null' ? url.slice(0, 200) : `${origin}${pathname}`;
  } catch {
    return url.slice(0, 200);
  }
}
