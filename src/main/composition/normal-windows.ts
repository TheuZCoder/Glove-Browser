import { ClosedWindows } from '../application/closed-windows';
import type { TabManager } from '../application/tab-manager';
import type { SavedWindow } from '../domain/session/saved-session';
import { recentlyClosedWindowItems } from '../domain/tab-menu/tab-menu';
import type { BrowserRuntime } from './runtime';
import type { ClosedWindowsMenu } from './tab-menu';

/** O que a janela que fecha precisa dar: o escopo e as abas com página web. */
type ClosingWindow = Pick<BrowserRuntime, 'scope'> & { tabs: Pick<TabManager, 'sessionWindow'> };

/**
 * Janelas normais (FEAT-148): abrir uma nova pelo menu da aba (Ctrl+N fica no teclado) e reabrir
 * a que fechou sem querer, com Ctrl+Shift+T quando a janela não tem aba fechada ou pela lista
 * "Abas fechadas recentemente". Só na memória; as janelas privadas e Tor nunca entram, e nada
 * roda até o usuário pedir.
 */
export function createNormalWindows(openWindow: (scope: 'normal', saved?: SavedWindow) => void) {
  const closed = new ClosedWindows();

  const reopen = (closedId?: number): void => {
    const saved = closed.take(closedId);
    if (saved) openWindow('normal', saved);
  };

  return {
    /** Uma janela normal nova, com a nova guia. */
    openNew: (): void => {
      openWindow('normal');
    },
    /** A janela vai fechar: guarda as abas dela, se for normal e tiver alguma página. */
    remember: ({ scope, tabs }: ClosingWindow): void => {
      if (scope === 'normal') closed.remember(tabs.sessionWindow());
    },
    /** Ctrl+Shift+T sem aba fechada na janela: só a janela normal traz de volta outra normal. */
    reopenFrom: ({ scope }: Pick<BrowserRuntime, 'scope'>): void => {
      if (scope === 'normal') reopen();
    },
    /** Os itens do menu da aba; a janela privada ou Tor não os mostra. */
    menu: ({ scope }: Pick<BrowserRuntime, 'scope'>): ClosedWindowsMenu => ({
      items: scope === 'normal' ? recentlyClosedWindowItems(closed.recent()) : [],
      reopen,
    }),
    /** Apagar o histórico esquece as janelas fechadas também (FEAT-023). */
    forget: (site: string | null): void => {
      closed.forget(site);
    },
  };
}

export type ClosedWindowsComposition = ReturnType<typeof createNormalWindows>;
