import { siteOf } from '../domain/blocker/site';
import type { BrowserRuntime } from './runtime';

export { capturePage } from '../infrastructure/electron/page-capture';

/**
 * Dá para capturar esta página (FEAT-110)? Só páginas da web, e nunca as de um site em modo
 * cofre (FEAT-060), que também não deixa o sistema tirar foto da janela.
 */
export function capturable({ tabs }: Pick<BrowserRuntime, 'tabs'>, url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  const site = siteOf(url);
  return !tabs.snapshot().some((tab) => tab.site === site && tab.pageStatus.vault);
}
