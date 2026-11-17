import type { WebPreferences } from 'electron';

/**
 * Preferências de toda aba web (RNF-SEG-01). Ficam numa função pura para que um teste garanta
 * que nenhuma aba nasce sem sandbox ou isolamento.
 */
export function tabWebPreferences(partition: string): WebPreferences {
  return {
    partition,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInSubFrames: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    // O corretor ortográfico baixa dicionários de um CDN do Google (RF-PRV-08).
    spellcheck: false,
    // Timers e animações de abas em segundo plano andam mais devagar (RF-RES-04, ADR-0007).
    backgroundThrottling: true,
  };
}

/** Preferências da UI do navegador: mesmas proteções, mais o preload que expõe `window.glove`. */
export function uiWebPreferences(preloadPath: string): WebPreferences {
  return {
    preload: preloadPath,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
    webviewTag: false,
    spellcheck: false,
  };
}
