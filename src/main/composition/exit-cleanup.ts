import type { App } from 'electron';
import { ExitCleanup, type ExitCleanupOptions } from '../application/exit-cleanup';

/**
 * Liga a limpeza ao sair (FEAT-046) ao `will-quit` do Electron: se houver limpeza, a saída
 * espera por ela e é pedida de novo; senão, só fecha os bancos.
 */
export function watchExit(app: App, options: ExitCleanupOptions): void {
  const cleanup = new ExitCleanup(options);
  app.on('will-quit', (event) => {
    const waiting = cleanup.beforeExit();
    if (!waiting) return;
    event.preventDefault();
    void waiting.then(() => {
      app.quit();
    });
  });
}
