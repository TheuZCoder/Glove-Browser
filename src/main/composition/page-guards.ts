import { createFingerprinting, type FingerprintingSources } from './fingerprinting';
import { createFormShield } from './form-shield';

/**
 * O que vigia as páginas pelo script das abas (Fase 8): o escudo de formulário (FEAT-055) e o
 * detector de fingerprinting que aprende (FEAT-057).
 */
export function createPageGuards(sources: FingerprintingSources) {
  createFormShield(sources);
  return createFingerprinting(sources);
}
