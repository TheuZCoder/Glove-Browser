import {
  clipboard,
  Menu,
  type BrowserWindow,
  type ContextMenuParams,
  type WebContents,
} from 'electron';
import {
  pageMenuEntries,
  type PageMenuCommand,
  type PageMenuContext,
  type PageMenuItem,
  type PageMenuTarget,
} from '../../domain/page-menu/page-menu';
import { withoutTracking } from '../../domain/tracking-redirects';
import { printPage, savePage } from './page-output';
import { capturePage, type CapturePage } from './page-capture';

/** O que o menu pede ao navegador; o resto ele faz direto na página. */
export type PageMenuActions = {
  openInBackground: (url: string) => void;
  openInPrivateWindow: (url: string) => void;
  /** Abre na janela Tor que já existe, ou numa nova (FEAT-138). */
  openInTorWindow: (url: string) => void;
  search: (text: string) => void;
  /** Esconde o elemento no ponto clicado, com uma regra pessoal (FEAT-094). */
  hideElementAt: (x: number, y: number) => void;
};

/** A parte da página que o menu usa; um teste troca por uma falsa. */
export type MenuPage = CapturePage &
  Pick<
    WebContents,
    | 'undo'
    | 'redo'
    | 'cut'
    | 'copy'
    | 'paste'
    | 'selectAll'
    | 'reload'
    | 'downloadURL'
    | 'copyImageAt'
    | 'navigationHistory'
    | 'print'
    | 'getURL'
    | 'isDestroyed'
    | 'replaceMisspelling'
  > & { session: Pick<WebContents['session'], 'addWordToSpellCheckerDictionary'> };

type MenuClick = Pick<ContextMenuParams, 'x' | 'y'> & PageMenuTarget;

/** As ações do navegador e a área de transferência (trocável no teste). */
export type PageMenuDeps = PageMenuActions & { writeText: (text: string) => void };

type Handler = (click: MenuClick, page: MenuPage, deps: PageMenuDeps, value?: string) => void;

const HANDLERS: Record<PageMenuCommand, Handler> = {
  'open-link-in-background': (click, _page, deps) => {
    deps.openInBackground(click.linkURL);
  },
  'open-link-in-private-window': (click, _page, deps) => {
    deps.openInPrivateWindow(click.linkURL);
  },
  'open-link-in-tor-window': (click, _page, deps) => {
    deps.openInTorWindow(click.linkURL);
  },
  // O link copiado já vai direto ao destino e sem `utm_*`, `fbclid` e afins (RF-PRV-09, FEAT-092).
  'copy-link': (click, _page, deps) => {
    deps.writeText(withoutTracking(click.linkURL) ?? click.linkURL);
  },
  'open-image-in-background': (click, _page, deps) => {
    deps.openInBackground(click.srcURL);
  },
  // Passa pelo gerenciador de downloads, com a mesma pergunta de onde salvar (FEAT-016).
  'save-image': (click, page) => {
    page.downloadURL(click.srcURL);
  },
  'copy-image': (click, page) => {
    page.copyImageAt(click.x, click.y);
  },
  'copy-image-address': (click, _page, deps) => {
    deps.writeText(click.srcURL);
  },
  // O endereço já vem pronto da regra (FEAT-164): http(s), nunca outro esquema.
  'open-selection-address': (_click, _page, deps, value) => {
    if (value !== undefined) deps.openInBackground(value);
  },
  'search-selection': (click, _page, deps) => {
    deps.search(click.selectionText.trim());
  },
  undo: (_click, page) => {
    page.undo();
  },
  redo: (_click, page) => {
    page.redo();
  },
  cut: (_click, page) => {
    page.cut();
  },
  copy: (_click, page) => {
    page.copy();
  },
  paste: (_click, page) => {
    page.paste();
  },
  'select-all': (_click, page) => {
    page.selectAll();
  },
  reload: (_click, page) => {
    page.reload();
  },
  'go-back': (_click, page) => {
    page.navigationHistory.goBack();
  },
  'go-forward': (_click, page) => {
    page.navigationHistory.goForward();
  },
  'save-page': (_click, page) => {
    savePage(page);
  },
  'print-page': (_click, page) => {
    printPage(page);
  },
  'capture-visible': (_click, page) => {
    void capturePage(page, 'visible');
  },
  'capture-full': (_click, page) => {
    void capturePage(page, 'full');
  },
  'hide-element': (click, _page, deps) => {
    deps.hideElementAt(click.x, click.y);
  },
  // O corretor do sistema (FEAT-099); a palavra guardada fica no dicionário do perfil.
  'replace-misspelling': (_click, page, _deps, value) => {
    if (value !== undefined) page.replaceMisspelling(value);
  },
  'add-to-dictionary': (click, page) => {
    if (click.misspelledWord) page.session.addWordToSpellCheckerDictionary(click.misspelledWord);
  },
};

/** Executa o item escolhido no menu. */
export function runPageMenuCommand(
  { command, value }: Pick<PageMenuItem, 'command' | 'value'>,
  click: MenuClick,
  page: MenuPage,
  deps: PageMenuDeps,
): void {
  HANDLERS[command](click, page, deps, value);
}

export type PageMenuOptions = {
  context: Omit<PageMenuContext, 'canGoBack' | 'canGoForward'>;
  actions: PageMenuActions;
};

/**
 * Mostra o menu nativo do botão direito (FEAT-085). Ele é montado a cada clique e descartado ao
 * fechar: nada fica na memória nem no processo da interface.
 */
export function showPageMenu(
  window: BrowserWindow,
  page: WebContents,
  click: ContextMenuParams,
  { context, actions }: PageMenuOptions,
): void {
  if (window.isDestroyed() || page.isDestroyed()) return;
  const entries = pageMenuEntries(click, {
    ...context,
    canGoBack: page.navigationHistory.canGoBack(),
    canGoForward: page.navigationHistory.canGoForward(),
  });
  const template = entries.map((entry) =>
    entry === null
      ? { type: 'separator' as const }
      : {
          label: entry.label,
          enabled: entry.enabled,
          click: () => {
            if (page.isDestroyed()) return;
            runPageMenuCommand(entry, click, page, {
              ...actions,
              writeText: (text) => {
                void clipboard.writeText(text);
              },
            });
          },
        },
  );
  Menu.buildFromTemplate(template).popup({ window });
}
