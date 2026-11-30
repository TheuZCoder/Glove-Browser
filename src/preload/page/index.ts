/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { watchBlockedEmbeds } from './embeds';
import { startFingerprintWatch } from './fingerprint';
import { startFormShield } from './form-shield';
import { exposeGlobalPrivacyControl } from './global-privacy-control';
import { watchMiniPlayer } from './mini-player';
import { forgetCrossSiteWindowName } from './window-name';

/**
 * Script das abas (Fase 8): roda em cada documento principal, no mundo isolado, antes dos
 * scripts da página. Escudo de formulário (FEAT-055), detector de fingerprinting (FEAT-057),
 * Global Privacy Control (FEAT-076), `window.name` apagado ao trocar de site (FEAT-114),
 * aviso do modo mini (FEAT-125) e incorporados só ao clicar (FEAT-121).
 */
if (window.top === window && (location.protocol === 'https:' || location.protocol === 'http:')) {
  forgetCrossSiteWindowName();
  startFormShield();
  startFingerprintWatch();
  exposeGlobalPrivacyControl();
  watchMiniPlayer();
  watchBlockedEmbeds();
}
