import type { WebPreferences } from 'electron';
import { spellcheckAvailable } from '../../domain/spellcheck/spellcheck';

/** Argumentos a mais do processo das abas, lidos a cada aba nova (FEAT-122). */
let tabArguments: () => string[] = () => [];

export function setTabArguments(source: () => string[]): void {
  tabArguments = source;
}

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
    // O corretor ortográfico só existe onde o sistema tem um (FEAT-099); a sessão decide se ele
    // está ligado. No Linux, ele baixaria dicionários de um CDN do Google (RF-PRV-08).
    spellcheck: spellcheckAvailable(process.platform),
    // Timers e animações de abas em segundo plano andam mais devagar (RF-RES-04, ADR-0007).
    backgroundThrottling: true,
    // RF-RES-12 (FEAT-078): vídeo e áudio com som só tocam depois de um clique ou tecla na página.
    // Sem som, o Chromium continua deixando tocar. O padrão do Electron toca tudo sozinho.
    autoplayPolicy: 'document-user-activation-required',
    additionalArguments: tabArguments(),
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
