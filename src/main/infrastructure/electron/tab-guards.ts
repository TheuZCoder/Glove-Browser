import type { BrowserWindowConstructorOptions, WebContents } from 'electron';
import type { PopupAcceptor, TabViewEvents } from '../../application/ports';
import { externalSchemeOf } from '../../domain/external-protocols';
import { isSafeWebUrl } from '../../domain/navigation';
import { isActivatingInput, UserActivation } from '../../domain/popups/popup-policy';
import { tabWebPreferences } from './web-preferences';

/** Opções que o Electron passa a `createWindow`; levam o WebContents do pop-up, fora dos tipos. */
export type PopupWindowOptions = BrowserWindowConstructorOptions & { webContents?: WebContents };

/** O que a superfície de abas faz com um pop-up aceito: põe numa aba e devolve o WebContents. */
export type PopupAdopter = (accept: PopupAcceptor, options: PopupWindowOptions) => WebContents;

export type PageGuardOptions = {
  /** Partição da janela: o pop-up nasce nela, com as proteções de toda aba. */
  partition: string;
  adoptPopup: PopupAdopter;
  /** Relógio dos gestos; os testes passam um falso. */
  now?: () => number;
};

/** O pedaço do WebContents que as guardas usam; os testes passam um objeto falso. */
export type GuardedContents = Pick<WebContents, 'on' | 'setWindowOpenHandler'>;

/**
 * Guardas de segurança de toda aba (RNF-SEG-05, checklist do Electron itens 13 a 15):
 * - pop-up só com gesto do usuário e sempre como aba do Glove (FEAT-009);
 * - fora da web, só esquemas da lista, com gesto, e o usuário confirma (FEAT-012). O resto
 *   (`file:`, `javascript:`, `glove:`...) é ignorado;
 * - links e redirecionamentos passam pelo HTTPS por padrão (FEAT-011) e pela limpeza de
 *   parâmetros (FEAT-018).
 */
export function guardPage(
  contents: GuardedContents,
  events: TabViewEvents,
  options: PageGuardOptions,
): void {
  const now = options.now ?? Date.now;
  const activation = new UserActivation();
  contents.on('input-event', (_event, input) => {
    const key = 'keyCode' in input && typeof input.keyCode === 'string' ? input.keyCode : undefined;
    if (isActivatingInput(input.type, key)) activation.record(now());
  });
  const requestExternal = (url: string) => {
    if (externalSchemeOf(url) !== null && activation.consume(now())) {
      events.onExternalProtocol(url);
    }
  };
  contents.setWindowOpenHandler(({ url, disposition }) => {
    if (!isSafeWebUrl(url)) {
      requestExternal(url);
      return { action: 'deny' };
    }
    if (!activation.consume(now())) {
      events.onPopupBlocked(url);
      return { action: 'deny' };
    }
    const accept = events.onPopupRequested(url, disposition === 'background-tab');
    if (!accept) return { action: 'deny' };
    return {
      action: 'allow',
      // A aba do pop-up vive por conta própria, mesmo se a aba de origem fechar.
      outlivesOpener: true,
      // Mesmas proteções de toda aba, por cima do que a página pedir em `features`.
      overrideBrowserWindowOptions: { webPreferences: tabWebPreferences(options.partition) },
      createWindow: (popup) => options.adoptPopup(accept, popup),
    };
  });
  guardNavigation(contents, events, requestExternal);
}

function guardNavigation(
  contents: GuardedContents,
  events: TabViewEvents,
  requestExternal: (url: string) => void,
): void {
  contents.on('will-navigate', (event) => {
    if (!isSafeWebUrl(event.url)) {
      event.preventDefault();
      requestExternal(event.url);
    } else if (events.onNavigationRequested(event.url)) {
      event.preventDefault();
    }
  });
  contents.on('will-redirect', (event) => {
    if (!isSafeWebUrl(event.url)) {
      event.preventDefault();
    } else if (event.isMainFrame && events.onNavigationRequested(event.url)) {
      event.preventDefault();
    }
  });
}
