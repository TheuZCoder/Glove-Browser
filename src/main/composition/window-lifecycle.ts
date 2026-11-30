import type { Session } from 'electron';
import type { SessionSaver } from '../application/session-saver';
import type { TorService } from '../application/tor-service';
import type { KeyInput } from '../domain/shortcuts';
import { watchWindowVisibility } from '../infrastructure/electron/window-visibility';
import type { TabSuspension } from './tab-suspension';
import type { BrowserRuntime } from './runtime';

/** O que a janela avisa quando recebe tecla, carrega ou fecha. */
export type WindowWatchers = {
  runtimes: Map<number, BrowserRuntime>;
  handleKeyInput: (runtime: BrowserRuntime, input: KeyInput) => boolean;
  sessionSaver: Pick<SessionSaver, 'freeze'>;
  tabSuspension: TabSuspension;
  torService: Pick<TorService, 'release'>;
  /** Esquece o que as janelas privadas deixaram (RF-PRV-02). */
  discardPrivateSession: (target: Session) => void;
};

/** Liga a janela ao teclado, à sessão salva e à limpeza de quando ela fecha. */
export function watchWindow(
  runtime: BrowserRuntime,
  target: Session,
  watchers: WindowWatchers,
): void {
  const { window, tabs, publisher, scope, tor } = runtime;
  const { runtimes } = watchers;
  const senderId = window.webContents.id;
  window.webContents.on('before-input-event', (event, input) => {
    // Na interface, o Esc fecha painéis e sugestões: ele não para a página (FEAT-087).
    if (input.key === 'Escape' && !input.shift) return;
    if (watchers.handleKeyInput(runtime, input)) event.preventDefault();
  });
  // Janela minimizada ou tela bloqueada: o vídeo tocando flutua no modo mini (FEAT-125) e só
  // depois as abas param de rodar (FEAT-103), para a aba do vídeo ficar de fora.
  watchWindowVisibility(window, (hidden) => {
    void tabs.miniPlayers.windowHidden(hidden).finally(() => {
      watchers.tabSuspension.windowHidden(tabs, hidden);
    });
  });
  window.webContents.on('did-finish-load', () => {
    publisher.flush();
  });
  // Antes de as abas fecharem: a última janela normal deixa as abas dela para a próxima vez.
  window.on('close', () => {
    if (scope !== 'normal') return;
    const otherNormal = [...runtimes.values()].some(
      (other) => other !== runtime && other.scope === 'normal',
    );
    if (!otherNormal) watchers.sessionSaver.freeze();
  });
  window.on('closed', () => {
    publisher.dispose();
    tabs.destroyAll();
    runtimes.delete(senderId);
    watchers.tabSuspension.reschedule();
    if (scope === 'private') watchers.discardPrivateSession(target);
    if (tor) watchers.torService.release();
  });
}
