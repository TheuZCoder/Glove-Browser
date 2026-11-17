import type { App } from 'electron';

export type AppHardeningOptions = {
  /** Preferência do usuário (FEAT-005); só vale se aplicada antes de `app.whenReady()`. */
  blockThirdPartyCookies: boolean;
};

/**
 * Regras globais que valem para todo o processo e para qualquer `WebContents`, inclusive os
 * criados no futuro (RNF-SEG-09). Tem de rodar antes de `app.whenReady()`: as opções do
 * Chromium só são lidas na inicialização.
 */
export function hardenApp(app: App, options: AppHardeningOptions): void {
  // RF-PRV-03 / ADR-0011: o Electron não expõe a configuração de cookies de terceiros do
  // Chrome. Esta opção do Chromium liga o bloqueio no serviço de rede, para todas as sessões:
  // cookies não são enviados nem gravados em contexto de terceiro (cabeçalhos e
  // `document.cookie`). `tests/e2e/third-party-cookies.spec.ts` avisa se uma atualização do
  // Electron mudar esse comportamento.
  if (options.blockThirdPartyCookies) {
    app.commandLine.appendSwitch('test-third-party-cookie-phaseout');
  }

  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
  });
}
