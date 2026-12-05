import type { App, Menu } from 'electron';
import { blinkSettings } from './appearance';
import { shareProcessPerSite } from './process-model';

export type AppHardeningOptions = {
  /** Preferência do usuário (FEAT-005); só vale se aplicada antes de `app.whenReady()`. */
  blockThirdPartyCookies: boolean;
  /** Escurecer sites sem modo escuro (FEAT-065); também só vale antes de `whenReady()`. */
  forceDarkPages: boolean;
  /** Menos animações (FEAT-107); também só vale antes de `whenReady()`. */
  lessMotion?: boolean;
  /** `Menu` do Electron; o menu padrão sai (checklist de segurança do Electron). */
  menu: Pick<typeof Menu, 'setApplicationMenu'>;
};

/**
 * Regras globais que valem para todo o processo e para qualquer `WebContents`, inclusive os
 * criados no futuro (RNF-SEG-09). Tem de rodar antes de `app.whenReady()`: as opções do
 * Chromium só são lidas na inicialização.
 */
export function hardenApp(app: App, options: AppHardeningOptions): void {
  // Sem `app.enableSandbox()`: ele põe em sandbox também o serviço de rede e o Glove entra em
  // laço de falhas onde o sandbox do Linux não existe (AppImage no Ubuntu 24.04, contêineres).
  // Toda aba e a UI já pedem `sandbox: true` (`web-preferences.ts`, com teste).
  // O menu padrão do Electron abre o DevTools e recarrega a UI (Ctrl+Shift+I, Ctrl+R); os
  // atalhos do Glove são tratados à parte, em `before-input-event`. Sem ele, menos memória.
  options.menu.setApplicationMenu(null);

  // FEAT-064: abas do mesmo site dividem um processo; sites e sessões diferentes, nunca.
  shareProcessPerSite(app.commandLine);

  // RF-PRV-03 / ADR-0011: o Electron não expõe a configuração de cookies de terceiros do
  // Chrome. Esta opção do Chromium liga o bloqueio no serviço de rede, para todas as sessões:
  // cookies não são enviados nem gravados em contexto de terceiro (cabeçalhos e
  // `document.cookie`). `tests/e2e/third-party-cookies.spec.ts` avisa se uma atualização do
  // Electron mudar esse comportamento.
  if (options.blockThirdPartyCookies) {
    app.commandLine.appendSwitch('test-third-party-cookie-phaseout');
  }

  // RF-PRV-11 (FEAT-034, D-11 = A): a lista de fontes instaladas é um dos traços mais
  // distintivos de um computador. Sem a API, a página não pede a lista nem por permissão.
  app.commandLine.appendSwitch('disable-blink-features', 'FontAccess');

  // RF-PRV-08 / ADR-0005 (FEAT-039): sem isto, um `<link rel="dns-prefetch">` da página faz o
  // Glove resolver o nome mesmo que nada daquele site seja carregado (e o bloqueador nunca vê,
  // porque não é requisição). `tests/e2e/privacy.spec.ts` falha se a opção parar de valer.
  // A mesma opção leva o modo escuro forçado dos sites (FEAT-065).
  app.commandLine.appendSwitch(
    'blink-settings',
    blinkSettings({ forceDarkPages: options.forceDarkPages }),
  );

  // FEAT-107: os sites leem `prefers-reduced-motion: reduce` (CSS e `matchMedia`), como se o
  // sistema pedisse menos movimento.
  if (options.lessMotion) app.commandLine.appendSwitch('force-prefers-reduced-motion');

  app.on('web-contents-created', (_event, contents) => {
    // GIF e PNG animados tocam uma vez e param: menos movimento e menos quadros para desenhar.
    if (options.lessMotion) contents.setImageAnimationPolicy('animateOnce');
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
    // Sem ouvinte, o Electron escolhe sozinho o primeiro aparelho Bluetooth que a página pedir.
    // Ainda não há diálogo para isso, então o pedido é recusado.
    contents.on('select-bluetooth-device', (event, _devices, callback) => {
      event.preventDefault();
      callback('');
    });
  });
}
