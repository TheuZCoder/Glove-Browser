import { isAbsolute, relative, resolve } from 'node:path';

/** Esquema próprio da interface (RNF-SEG-06): a UI não é servida por `file://`. */
export const UI_SCHEME = 'glove';
const UI_HOST = 'ui';
export const UI_URL = `${UI_SCHEME}://${UI_HOST}/index.html`;

/**
 * Arquivo da pasta da interface para um endereço `glove://ui/...`, ou `null` se o endereço é de
 * outro host ou tenta sair da pasta (`..`, caminho absoluto, barra invertida codificada).
 */
export function uiFilePath(rendererDirectory: string, address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== `${UI_SCHEME}:` || url.host !== UI_HOST) return null;
  let path: string;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (path.includes('\0') || path.includes('\\')) return null;
  const file = resolve(rendererDirectory, `.${path === '/' ? '/index.html' : path}`);
  const inside = relative(rendererDirectory, file);
  if (inside === '' || inside.startsWith('..') || isAbsolute(inside)) return null;
  return file;
}
