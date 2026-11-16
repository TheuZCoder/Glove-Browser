import type { App } from 'electron';

/**
 * Regras globais do checklist de segurança do Electron que valem para qualquer `WebContents`,
 * inclusive os criados no futuro (RNF-SEG-09).
 */
export function hardenApp(app: App): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
  });
}
