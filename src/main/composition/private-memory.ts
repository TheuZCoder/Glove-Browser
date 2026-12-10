import type { Session } from 'electron';
import type { BlockerService } from '../application/blocker-service';
import type { ProtectionScope } from '../application/ports';
import { HttpExceptions } from '../domain/https-first';
import type { BrowserRuntime } from './runtime';

/**
 * O que as janelas privadas guardam só enquanto alguma está aberta (RF-PRV-02): o HTTP aceito
 * por site (FEAT-011) e as exceções do bloqueador. A sessão de cada uma some quando ela fecha;
 * o resto, quando a última fecha.
 */
export function createPrivateMemory(sources: {
  runtimes: () => Iterable<BrowserRuntime>;
  blocker: Pick<BlockerService, 'forgetPrivateOverrides'>;
  discardSession: (target: Session) => void;
}) {
  /** HTTP aceito por site: só na memória; o das janelas privadas some com elas. */
  const httpExceptions = new HttpExceptions();
  let privateHttpExceptions = new HttpExceptions();
  return {
    httpExceptions: (scope: ProtectionScope): HttpExceptions =>
      scope === 'private' ? privateHttpExceptions : httpExceptions,
    /** Esquece o que as janelas privadas deixaram, quando a última delas fecha (RF-PRV-02). */
    discardPrivateSession: (target: Session): void => {
      sources.discardSession(target);
      const privateWindowsLeft = [...sources.runtimes()].some(({ scope }) => scope === 'private');
      if (privateWindowsLeft) return;
      sources.blocker.forgetPrivateOverrides();
      privateHttpExceptions = new HttpExceptions();
    },
  };
}
