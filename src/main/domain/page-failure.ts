import type { LoadErrorKind } from '../../contracts/browser-state';

/** Falhas do processo da página, e não da rede (FEAT-044). */
export type PageFailureKind = Extract<LoadErrorKind, 'crashed' | 'out-of-memory' | 'unresponsive'>;

const PAGE_FAILURES: readonly LoadErrorKind[] = ['crashed', 'out-of-memory', 'unresponsive'];

/**
 * O motivo do `render-process-gone` do Electron no erro que a aba mostra; `null` quando a saída
 * foi normal (`clean-exit`) e a aba não precisa de aviso.
 */
export function pageGoneKind(reason: string): PageFailureKind | null {
  if (reason === 'clean-exit') return null;
  // O sistema ou o Chromium tiraram a página por falta de memória.
  if (reason === 'oom' || reason === 'memory-eviction') return 'out-of-memory';
  return 'crashed';
}

/** O erro é do processo da página: recarregar precisa de um processo novo. */
export function isPageFailure(kind: LoadErrorKind): kind is PageFailureKind {
  return PAGE_FAILURES.includes(kind);
}
