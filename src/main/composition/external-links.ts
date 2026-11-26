import type { App } from 'electron';
import { ExternalLinks } from '../application/external-links';
import type { ProtectionScope } from '../application/ports';
import { externalLinkOf } from '../domain/external-links/external-link';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { BrowserRuntime } from './runtime';

export type ExternalLinkSources = {
  runtimes: () => Iterable<BrowserRuntime>;
  quarantine: () => boolean;
  openWindow: (scope: ProtectionScope, address?: string, quarantined?: boolean) => void;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

function bringToFront({ window }: BrowserRuntime): void {
  if (window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

/**
 * Links de outros aplicativos (FEAT-058): o Glove aberto de novo passa o link para esta
 * instância (`second-instance`), e o macOS manda `open-url`.
 */
export function createExternalLinks(app: App, sources: ExternalLinkSources) {
  const links = new ExternalLinks<BrowserRuntime>({
    windows: sources.runtimes,
    quarantine: sources.quarantine,
    openWindow: sources.openWindow,
    focus: bringToFront,
  });
  app.on('second-instance', (_event, argv) => {
    links.receive(externalLinkOf(argv));
  });
  app.on('open-url', (event, url) => {
    event.preventDefault();
    const link = externalLinkOf([url]);
    if (link !== null) links.receive(link);
  });
  return {
    /** O link com que o Glove foi aberto vai ganhar uma janela própria. */
    opensWindow: (argv: readonly string[]) => externalLinkOf(argv) !== null,
    /** Depois das janelas da partida: o link com que o Glove foi aberto, e os que esperavam. */
    ready: (argv: readonly string[]) => {
      const link = externalLinkOf(argv);
      if (link !== null) links.receive(link);
      links.ready();
    },
    handlers: (): Pick<IpcHandlers, 'tabs:open-normally'> => ({
      'tabs:open-normally': (_input, sender) => {
        links.openNormally(sources.runtimeOf(sender));
      },
    }),
  };
}
