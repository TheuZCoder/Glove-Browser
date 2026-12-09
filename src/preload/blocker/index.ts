/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { ipcRenderer, webFrame } from 'electron';
import { COSMETIC_CHANNELS, type CosmeticFeatures } from '../../contracts/cosmetic-filters';
import {
  collectChanged,
  featuresOf,
  KnownFeatures,
  pendingCount,
  type ChangedElements,
} from './dom-features';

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

/** Espera o DOM parar de mudar por isto antes de ler (o mesmo ritmo do Ghostery). */
const QUIET_MS = 25;
/** Um site que nunca para de mudar é lido ao menos uma vez por segundo. */
const MAX_WAIT_MS = 1000;
/** Com tantos elementos esperando, lê na hora, para a lista não crescer sem fim. */
const MAX_PENDING = 512;

function sendFeatures(features: CosmeticFeatures): void {
  void ipcRenderer.invoke(COSMETIC_CHANNELS.features, location.href, features);
}

/**
 * Pede CSS para ids, classes e links que aparecerem no DOM (FEAT-145). No lugar do `DOMMonitor`
 * do Ghostery: uma troca de atributo lê só o elemento que mudou, não tudo o que há dentro dele.
 */
function watchDom(): void {
  const known = new KnownFeatures();
  const pending: ChangedElements = { own: new Set(), trees: new Set() };
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  let maxTimer: ReturnType<typeof setTimeout> | undefined;
  const read = () => {
    clearTimeout(quietTimer);
    clearTimeout(maxTimer);
    quietTimer = maxTimer = undefined;
    const features = known.pickNew(featuresOf(pending));
    pending.own.clear();
    pending.trees.clear();
    if (features) sendFeatures(features);
  };
  pending.trees.add(document.documentElement);
  read();
  new MutationObserver((mutations) => {
    collectChanged(mutations, pending);
    if (pendingCount(pending) > MAX_PENDING) {
      read();
      return;
    }
    clearTimeout(quietTimer);
    quietTimer = setTimeout(read, QUIET_MS);
    maxTimer ??= setTimeout(read, MAX_WAIT_MS);
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'id', 'href'],
    childList: true,
    subtree: true,
  });
}

if (window.top === window && (location.protocol === 'https:' || location.protocol === 'http:')) {
  startCosmetics();
}
