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

/** Só o servidor do Vite na própria máquina serve a UI no desenvolvimento. */
const DEV_SERVER_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

function isLocalDevServer(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return url.protocol === 'http:' && DEV_SERVER_HOSTS.has(url.hostname);
}

/**
 * Endereço que a janela da UI carrega (BUG-005). A UI tem o preload com `window.glove`, então
 * no app empacotado ela é sempre a embutida: uma variável de ambiente (`ELECTRON_RENDERER_URL`)
 * não pode trocá-la por uma página qualquer, como os fuses já impedem com o `NODE_OPTIONS`.
 */
export function uiStartUrl(options: {
  devServerUrl: string | undefined;
  packaged: boolean;
}): string {
  const { devServerUrl, packaged } = options;
  if (packaged || devServerUrl === undefined || !isLocalDevServer(devServerUrl)) return UI_URL;
  return devServerUrl;
}
