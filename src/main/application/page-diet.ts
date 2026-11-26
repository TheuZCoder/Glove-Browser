/** Uma resposta que chegou a uma página. */
export type DietResponse = {
  contentsId: number;
  bytes: number;
  /** O documento principal: começa uma página nova. */
  mainFrame: boolean;
  /** Site do documento principal, quando `mainFrame`. */
  site: string | null;
};

export type PageDietDependencies = {
  /** Peso máximo do perfil atual, em bytes; `null` desliga a dieta. */
  budgetBytes: () => number | null;
  /** Liga (com o aviso de cada pedido parado) ou desliga a dieta de um conteúdo. */
  trim: (contentsId: number, onTrimmed: (() => void) | null) => void;
  /** Passa a ouvir (ou para) as respostas das páginas. */
  listen: (listening: boolean) => void;
  onChange: () => void;
};

type DietPage = { site: string | null; bytes: number; over: boolean; trimmed: number };

/**
 * Dieta de página (FEAT-059, RF-RES-10). Soma o que cada página baixa; passou do peso do
 * perfil, o que é pesado e dispensável para de baixar até a página trocar. O usuário pode
 * liberar o site até fechar o Glove.
 */
export class PageDiet {
  private readonly pages = new Map<number, DietPage>();
  /** Sites que o usuário liberou nesta execução. */
  private readonly released = new Set<string>();
  private listening = false;

  constructor(private readonly deps: PageDietDependencies) {}

  /** Liga ou desliga conforme o perfil. Chamado a cada mudança de configuração. */
  reschedule(): void {
    const on = this.deps.budgetBytes() !== null;
    if (on === this.listening) return;
    this.listening = on;
    this.deps.listen(on);
    if (on) return;
    const changed = this.untrim([...this.pages.keys()]);
    this.pages.clear();
    if (changed) this.deps.onChange();
  }

  received({ contentsId, bytes, mainFrame, site }: DietResponse): void {
    const budget = this.deps.budgetBytes();
    if (budget === null) return;
    if (mainFrame) {
      const changed = this.untrim([contentsId]);
      this.pages.set(contentsId, { site, bytes: 0, over: false, trimmed: 0 });
      if (changed) this.deps.onChange();
    }
    const page = this.pages.get(contentsId);
    if (!page) return;
    page.bytes += bytes;
    if (page.over || page.bytes <= budget) return;
    if (page.site !== null && this.released.has(page.site)) return;
    page.over = true;
    this.deps.trim(contentsId, () => {
      page.trimmed += 1;
      this.deps.onChange();
    });
    this.deps.onChange();
  }

  /** Pedidos parados na página, se ela passou do peso; `null` se está dentro. */
  trimmedOf(contentsId: number): number | null {
    const page = this.pages.get(contentsId);
    return page?.over ? page.trimmed : null;
  }

  /** O usuário liberou o site: as páginas dele voltam a baixar tudo. */
  release(site: string): void {
    this.released.add(site);
    const ids = [...this.pages].filter(([, page]) => page.site === site).map(([id]) => id);
    this.untrim(ids);
    this.deps.onChange();
  }

  /** O conteúdo fechou. */
  forget(contentsId: number): void {
    this.untrim([contentsId]);
    this.pages.delete(contentsId);
  }

  private untrim(ids: readonly number[]): boolean {
    let changed = false;
    for (const id of ids) {
      const page = this.pages.get(id);
      if (!page?.over) continue;
      page.over = false;
      this.deps.trim(id, null);
      changed = true;
    }
    return changed;
  }
}
