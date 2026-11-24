import type { SavedWindow } from '../domain/session/saved-session';
import type { Logger, SessionRepository } from './ports';

export type SessionSaverOptions = {
  /** As janelas normais agora; as privadas nunca entram. */
  windows: () => SavedWindow[];
  repository: SessionRepository;
  /** A preferência "Restaurar abas" (desligada por padrão). */
  enabled: () => boolean;
  logger: Logger;
  delayMs: number;
};

/**
 * Grava as abas das janelas normais para a próxima partida (FEAT-024). As mudanças são juntadas
 * por `delayMs` e só vão para o disco quando a lista de endereços muda, não a cada carregamento.
 */
export class SessionSaver {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private written: string | null = null;
  private frozen = false;

  constructor(private readonly options: SessionSaverOptions) {}

  schedule(): void {
    if (this.timer !== null || this.frozen || !this.options.enabled()) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, this.options.delayMs);
    this.timer.unref();
  }

  /** Grava agora o que estiver pendente. */
  flush(): void {
    this.cancel();
    if (this.frozen || !this.options.enabled()) return;
    const windows = this.options.windows();
    const text = JSON.stringify(windows);
    if (text === this.written) return;
    try {
      if (windows.length > 0) this.options.repository.save(windows);
      else this.options.repository.remove();
      this.written = text;
    } catch (error) {
      this.options.logger.error('Glove: falha ao salvar as abas para a próxima vez.', error);
    }
  }

  /**
   * A última janela normal vai fechar: grava as abas dela e para de acompanhar, senão o
   * fechamento das abas apagaria a sessão. Uma janela normal nova chama `resume`.
   */
  freeze(): void {
    this.flush();
    this.frozen = true;
  }

  resume(): void {
    this.frozen = false;
  }

  /** O usuário desligou a opção: nada de abas guardadas no disco. */
  forget(): void {
    this.cancel();
    this.written = null;
    try {
      this.options.repository.remove();
    } catch (error) {
      this.options.logger.error('Glove: falha ao apagar as abas salvas.', error);
    }
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
