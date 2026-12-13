import type { DownloadState, DownloadStateName } from '../../contracts/downloads';
import type { PublishUrgency } from './state-publisher';

/** O download no Electron, visto pela lista. Mantém a aplicação sem Electron. */
export type DownloadHandle = {
  pause(): void;
  resume(): void;
  cancel(): void;
  /** O Chromium consegue continuar um download interrompido. */
  canResume(): boolean;
  /** Mostra o arquivo baixado no gerenciador de arquivos do sistema. Nunca o abre. */
  showInFolder(): void;
  /** O endereço do download permite baixar de novo (só http e https). */
  canRetry(): boolean;
  /** Começa outro download do mesmo endereço; ele entra na lista como um download novo. */
  retry(): void;
};

export type DownloadProgress = {
  /** Nome escolhido no diálogo "salvar como", quando muda. */
  fileName?: string;
  receivedBytes: number;
  totalBytes: number;
  paused: boolean;
  interrupted: boolean;
};

export type DownloadOutcome = Extract<DownloadStateName, 'completed' | 'cancelled' | 'interrupted'>;

type Entry = { handle: DownloadHandle; state: DownloadState };

/** Acima disso, os downloads terminados mais antigos saem da lista. */
export const MAX_DOWNLOADS = 100;

const FINISHED: ReadonlySet<DownloadStateName> = new Set(['completed', 'cancelled', 'interrupted']);

/**
 * Downloads de uma sessão de navegação (RF-DAT-03): a sessão normal tem uma lista, e cada
 * janela privada tem a sua. A lista vive só na memória; o arquivo fica no disco.
 */
export class DownloadList {
  private readonly entries = new Map<number, Entry>();
  private nextId = 1;
  /** A linha que pediu "baixar de novo" e sai quando o download novo chegar (FEAT-155). */
  private retrying: number | null = null;

  /**
   * `onChange` recebe `background` quando só o progresso em bytes mudou: o Electron avisa a
   * cada pedaço recebido, e a UI não precisa de mais que 4 atualizações por segundo.
   */
  constructor(private readonly onChange: (urgency?: PublishUrgency) => void) {}

  /** Um download começou. Devolve o id que a UI usa nos comandos. */
  add(handle: DownloadHandle, fileName: string, totalBytes: number): number {
    const id = this.nextId++;
    if (this.retrying !== null) this.entries.delete(this.retrying);
    this.retrying = null;
    this.entries.set(id, {
      handle,
      state: {
        id,
        fileName,
        state: 'progressing',
        receivedBytes: 0,
        totalBytes: Math.max(0, totalBytes),
        canResume: false,
        canRetry: false,
      },
    });
    this.trim();
    this.onChange();
    return id;
  }

  progress(id: number, progress: DownloadProgress): void {
    const entry = this.entries.get(id);
    if (!entry || FINISHED.has(entry.state.state)) return;
    const { handle, state } = entry;
    const previous = state.state;
    entry.state = {
      ...state,
      fileName: progress.fileName ?? state.fileName,
      receivedBytes: progress.receivedBytes,
      totalBytes: Math.max(0, progress.totalBytes),
      state: progress.interrupted ? 'interrupted' : progress.paused ? 'paused' : 'progressing',
      canResume: progress.interrupted && handle.canResume(),
    };
    const onlyBytes = entry.state.state === previous && entry.state.fileName === state.fileName;
    if (onlyBytes) this.onChange('background');
    else this.onChange();
  }

  finish(id: number, outcome: DownloadOutcome, receivedBytes?: number): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.state = {
      ...entry.state,
      state: outcome,
      receivedBytes: receivedBytes ?? entry.state.receivedBytes,
      canResume: false,
      canRetry: outcome !== 'completed' && entry.handle.canRetry(),
    };
    this.onChange();
  }

  /** Some sem deixar rastro: o usuário cancelou o "salvar como" antes de começar. */
  remove(id: number): void {
    if (this.entries.delete(id)) this.onChange();
  }

  pause(id: number): void {
    const entry = this.entries.get(id);
    if (entry?.state.state === 'progressing') entry.handle.pause();
  }

  resume(id: number): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    const { state, canResume } = entry.state;
    if (state === 'paused' || (state === 'interrupted' && canResume)) entry.handle.resume();
  }

  cancel(id: number): void {
    const entry = this.entries.get(id);
    if (entry && !FINISHED.has(entry.state.state)) entry.handle.cancel();
  }

  /**
   * Baixar de novo o que falhou ou foi cancelado (FEAT-155). O download novo passa pelos mesmos
   * avisos e bloqueios de qualquer download e, quando chega, toma o lugar da linha velha no topo,
   * numa atualização só: a lista não pisca vazia no meio. Se ele nunca chegar, a linha velha fica
   * e o botão continua lá. Um segundo clique antes de ele chegar não baixa duas vezes.
   */
  retry(id: number): void {
    const entry = this.entries.get(id);
    if (!entry?.state.canRetry || this.retrying === id) return;
    this.retrying = id;
    entry.handle.retry();
  }

  showInFolder(id: number): void {
    const entry = this.entries.get(id);
    if (entry?.state.state === 'completed') entry.handle.showInFolder();
  }

  /** Tira da lista os downloads terminados. Os arquivos continuam no disco. */
  clearFinished(): void {
    let removed = false;
    for (const [id, entry] of this.entries) {
      if (FINISHED.has(entry.state.state)) {
        this.entries.delete(id);
        removed = true;
      }
    }
    if (removed) this.onChange();
  }

  /** Pausa o que está baixando agora (modo jogo, FEAT-151) e devolve quais pausou. */
  pauseAll(): number[] {
    const paused: number[] = [];
    for (const [id, entry] of this.entries) {
      if (entry.state.state !== 'progressing') continue;
      entry.handle.pause();
      paused.push(id);
    }
    return paused;
  }

  /** A janela privada fechou: o que ainda baixa é cancelado e a lista some. */
  cancelAll(): void {
    for (const entry of this.entries.values()) {
      if (!FINISHED.has(entry.state.state)) entry.handle.cancel();
    }
    this.entries.clear();
  }

  /** Do mais novo para o mais antigo. */
  snapshot(): DownloadState[] {
    return [...this.entries.values()].map(({ state }) => state).reverse();
  }

  private trim(): void {
    for (const [id, entry] of this.entries) {
      if (this.entries.size <= MAX_DOWNLOADS) return;
      if (FINISHED.has(entry.state.state)) this.entries.delete(id);
    }
  }
}
