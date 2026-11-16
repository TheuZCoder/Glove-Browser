import { promises as fs } from 'node:fs';
import { ElectronBlocker } from '@ghostery/adblocker-electron';
import type { Session } from 'electron';
import type { ContentBlocker } from '../../application/ports';

/**
 * Adaptador do Ghostery Adblocker (ADR-0003). Na primeira execução baixa as listas
 * pré-compiladas do CDN da Ghostery e guarda o motor em cache; depois lê do disco (ADR-0005).
 */
export class GhosteryBlocker implements ContentBlocker {
  private engine: ElectronBlocker | null = null;

  constructor(
    /** A sessão só existe depois de `app.whenReady()`, por isso é obtida sob demanda. */
    private readonly session: () => Session,
    private readonly cachePath: string,
  ) {}

  async initialize(): Promise<void> {
    this.engine = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, {
      path: this.cachePath,
      read: fs.readFile,
      write: fs.writeFile,
    });
  }

  setEnabled(enabled: boolean): void {
    if (!this.engine) return;
    const session = this.session();
    const active = this.engine.isBlockingEnabled(session);
    if (enabled && !active) this.engine.enableBlockingInSession(session);
    else if (!enabled && active) this.engine.disableBlockingInSession(session);
  }
}
