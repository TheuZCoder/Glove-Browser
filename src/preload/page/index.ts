/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { startFingerprintWatch } from './fingerprint';
import { startFormShield } from './form-shield';

/**
 * Script das abas (Fase 8): roda em cada documento principal, no mundo isolado, antes dos
 * scripts da página. Escudo de formulário (FEAT-055) e detector de fingerprinting (FEAT-057).
 */
if (window.top === window && (location.protocol === 'https:' || location.protocol === 'http:')) {
  startFormShield();
  startFingerprintWatch();
}
