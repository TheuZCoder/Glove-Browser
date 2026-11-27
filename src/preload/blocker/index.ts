/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { DOMMonitor } from '@ghostery/adblocker-content';
import { ipcRenderer, webFrame } from 'electron';
import { COSMETIC_CHANNELS, type CosmeticFeatures } from '../../contracts/cosmetic-filters';

/**
 * Script cosmético das abas (BUG-004): substitui o preload do Ghostery. Roda no mundo isolado de
 * cada documento principal, antes dos scripts da página.
 *
 * O do Ghostery pede os filtros com `invoke` e o processo principal devolve os scriptlets com
 * `executeJavaScript`: chegam depois dos scripts iniciais da página. No YouTube isso é tarde
 * demais, porque a resposta do player (com os anúncios) vem num script logo no começo do HTML.
 * Aqui o pedido é síncrono e os scriptlets rodam no mundo da página já, antes de qualquer script
 * dela; `webFrame.executeJavaScript` não passa pela CSP nem pelos Trusted Types da página.
 */

function runInPage(script: string): void {
  // O erro de um scriptlet fica no console da página e não afeta os outros.
  webFrame.executeJavaScript(script).catch(() => undefined);
}

function startCosmetics(): void {
  const scripts: unknown = ipcRenderer.sendSync(COSMETIC_CHANNELS.start, location.href);
  // `null`: página sem proteção cosmética (exceção do usuário ou do filtro); nada a vigiar.
  if (!Array.isArray(scripts)) return;
  for (const script of scripts) if (typeof script === 'string') runInPage(script);
  // Depois que o DOM existe, só pede CSS para ids e classes que aparecerem (como o Ghostery).
  window.addEventListener('DOMContentLoaded', watchDom, { once: true, passive: true });
}

function watchDom(): void {
  const monitor = new DOMMonitor((update) => {
    if (update.type !== 'features') return;
    const features: CosmeticFeatures = {
      ids: update.ids,
      classes: update.classes,
      hrefs: update.hrefs,
    };
    void ipcRenderer.invoke(COSMETIC_CHANNELS.features, location.href, features);
  });
  monitor.queryAll(window);
  monitor.start(window);
}

if (window.top === window && (location.protocol === 'https:' || location.protocol === 'http:')) {
  startCosmetics();
}
