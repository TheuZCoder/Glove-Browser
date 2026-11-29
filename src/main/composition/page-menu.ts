import type { ContextMenuParams, WebContents } from 'electron';
import { FALLBACK_SEARCH_ENGINE, SEARCH_ENGINES } from '../../contracts/settings';
import { searchFor } from '../domain/navigation';
import type { Preferences } from '../domain/preferences';
import { showPageMenu } from '../infrastructure/electron/page-menu';
import { hideElement, type HideElementDeps } from './hide-element';
import { capturable } from './page-capture';
import type { BrowserRuntime } from './runtime';

export type PageMenuSources = {
  preferences: () => Preferences;
  /** Abre uma janela do navegador; o menu só pede a privada, já com o endereço. */
  openWindow: (scope: 'private', restore: undefined, options: { address: string }) => void;
  logger: { warn: (message: string) => void };
  /** As regras pessoais, para "Esconder este elemento" (FEAT-094). */
  customFilters: HideElementDeps['customFilters'];
};

/**
 * Menu do botão direito das páginas de uma janela (FEAT-085). Abrir em nova aba fica nesta
 * janela (a Tor continua no Tor); só a janela normal oferece a janela privada.
 */
export function pageMenuOf(
  runtime: () => BrowserRuntime,
  sources: PageMenuSources,
): (page: WebContents, click: ContextMenuParams) => void {
  return (page, click) => {
    const { window, tabs, scope, tor } = runtime();
    const engine = SEARCH_ENGINES[sources.preferences().searchEngine ?? FALLBACK_SEARCH_ENGINE];
    const openInBackground = (url: string) => {
      try {
        tabs.openInBackground(url);
      } catch {
        // Limite de abas: o menu não tem onde avisar, e o usuário vê que nada abriu.
        sources.logger.warn('Glove: link do menu não abriu: limite de abas atingido.');
      }
    };
    showPageMenu(window, page, click, {
      context: {
        offersPrivateWindow: scope === 'normal' && !tor,
        searchEngineName: engine.name,
        canHideElements: scope === 'normal' && !tor && /^https?:\/\//i.test(page.getURL()),
        canCapture: capturable(runtime(), page.getURL()),
      },
      actions: {
        openInBackground,
        openInPrivateWindow: (address) => {
          sources.openWindow('private', undefined, { address });
        },
        search: (text) => {
          openInBackground(searchFor(text, engine.searchUrl));
        },
        hideElementAt: (x, y) => {
          void hideElement(window, page, { x, y }, sources);
        },
      },
    });
  };
}
