import { createFingerprinting, type FingerprintingSources } from './fingerprinting';
import { WindowNameSites } from '../domain/window-name';
import { listenWindowName } from '../infrastructure/electron/window-name';
import { createEmbeds } from './embeds';
import { createFormShield } from './form-shield';

/**
 * O que vigia as páginas pelo script das abas (Fase 8): o escudo de formulário (FEAT-055), o
 * detector de fingerprinting que aprende (FEAT-057), o `window.name` que não passa de um site
 * para outro (FEAT-114) e os incorporados que só carregam ao clicar (FEAT-121).
 */
export function createPageGuards(sources: FingerprintingSources) {
  createFormShield(sources);
  listenWindowName(new WindowNameSites());
  return { ...createFingerprinting(sources), ...createEmbeds(sources) };
}
