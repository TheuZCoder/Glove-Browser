import type { ScreenSharePrompt, ScreenShareSource } from '../../contracts/screen-share';

export type ScreenShareRequest = {
  /** Aba (conteúdo web) cujo documento principal pediu. */
  contentsId: number;
  site: string;
  /** A página pediu som junto (`getDisplayMedia({ audio: true })`). */
  audioRequested: boolean;
};

/** O que o usuário escolheu: a tela ou janela e se o som do computador vai junto. */
export type ScreenShareChoice = { source: ScreenShareSource; audio: boolean };

export type ScreenShareDependencies = {
  /** Telas e janelas do sistema, com miniaturas; lidas só com o diálogo aberto. */
  listSources: () => Promise<ScreenShareSource[]>;
  /** O sistema manda o som do computador (`loopback`): só no Windows. */
  supportsSystemAudio: boolean;
  onChange: () => void;
  /** A página começou a ver a tela: ícone da aba, diário e modo tela compartilhada. */
  onStarted: (contentsId: number, site: string) => void;
};

type Pending = ScreenSharePrompt & {
  contentsId: number;
  /** A lista que o diálogo mostrou: só um id dela pode ser escolhido. */
  shown: ScreenShareSource[];
  resolve: (choice: ScreenShareChoice | null) => void;
};

/**
 * Compartilhar a tela (FEAT-160, RF-PRM-07). Todo pedido pergunta, nunca é lembrado; um por
 * aba de cada vez (outro pedido enquanto o diálogo está aberto é negado). Trocar de página ou
 * fechar a aba nega o que estava esperando.
 */
export class ScreenShareService {
  private nextPromptId = 1;
  private readonly pending = new Map<number, Pending>();

  constructor(private readonly deps: ScreenShareDependencies) {}

  request(request: ScreenShareRequest): Promise<ScreenShareChoice | null> {
    if (this.pending.has(request.contentsId)) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.pending.set(request.contentsId, {
        id: this.nextPromptId++,
        contentsId: request.contentsId,
        site: request.site,
        canShareAudio: request.audioRequested && this.deps.supportsSystemAudio,
        shown: [],
        resolve,
      });
      this.deps.onChange();
    });
  }

  promptFor(contentsId: number | null): ScreenSharePrompt | null {
    const pending = contentsId === null ? undefined : this.pending.get(contentsId);
    if (!pending) return null;
    const { id, site, canShareAudio } = pending;
    return { id, site, canShareAudio };
  }

  /** Lê as telas e janelas para o diálogo; `[]` se o pedido já acabou. */
  async sources(promptId: number): Promise<ScreenShareSource[]> {
    const pending = this.find(promptId);
    if (!pending) return [];
    const sources = await this.deps.listSources();
    // O pedido pode ter acabado enquanto o sistema lia as janelas.
    if (this.find(promptId) !== pending) return [];
    pending.shown = sources;
    return sources;
  }

  /** `sourceId` `null` é cancelar. Um id fora da lista mostrada também nega. */
  answer(promptId: number, sourceId: string | null, audio: boolean): void {
    const pending = this.find(promptId);
    if (!pending) return;
    this.pending.delete(pending.contentsId);
    const source = pending.shown.find(({ id }) => id === sourceId);
    if (source) {
      pending.resolve({ source, audio: audio && pending.canShareAudio });
      this.deps.onStarted(pending.contentsId, pending.site);
    } else {
      pending.resolve(null);
    }
    this.deps.onChange();
  }

  /** A aba trocou de página ou fechou: o pedido que esperava é negado. */
  resetTab(contentsId: number): void {
    const pending = this.pending.get(contentsId);
    if (!pending) return;
    this.pending.delete(contentsId);
    pending.resolve(null);
    this.deps.onChange();
  }

  private find(promptId: number): Pending | undefined {
    return [...this.pending.values()].find(({ id }) => id === promptId);
  }
}
