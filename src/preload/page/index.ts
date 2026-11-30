/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { startFingerprintWatch } from './fingerprint';
import { startFormShield } from './form-shield';
import { exposeGlobalPrivacyControl } from './global-privacy-control';
import { watchMiniPlayer } from './mini-player';

/**
 * Script das abas (Fase 8): roda em cada documento principal, no mundo isolado, antes dos
 * scripts da página. Escudo de formulário (FEAT-055), detector de fingerprinting (FEAT-057) e
 * Global Privacy Control (FEAT-076). Aviso do modo mini (FEAT-125).
 */
if (window.top === window && (location.protocol === 'https:' || location.protocol === 'http:')) {
  startFormShield();
  startFingerprintWatch();
  exposeGlobalPrivacyControl();
  watchMiniPlayer();
}
