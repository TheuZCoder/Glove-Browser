/** "Guardar as abas desta janela" (FEAT-120): o que vai para a lista. */

/** Título maior que isso é cortado: a lista mostra uma linha por aba. */
export const MAX_SAVED_TITLE = 300;
/** Endereço maior que isso não entra; um `data:` gigante não vira uma linha de lista. */
export const MAX_SAVED_URL = 4096;
/** Ícone maior que isso fica de fora; a linha entra sem ele. */
export const MAX_SAVED_FAVICON = 16 * 1024;

/** A aba como a janela a descreve. */
export type SavableTab = {
  id: number;
  url: string;
  title: string;
  favicon: string | null;
  pinned: boolean;
  isNewTab: boolean;
};

export type TabToSave = { url: string; title: string; favicon: string | null };

/** As abas que a janela guarda: as fixadas ficam, e a nova guia e o que não é página não contam. */
export function tabsToSave(
  tabs: readonly SavableTab[],
  isVault: (url: string) => boolean = () => false,
): { ids: number[]; saved: TabToSave[] } {
  const ids: number[] = [];
  const saved: TabToSave[] = [];
  for (const tab of tabs) {
    if (tab.pinned || tab.isNewTab) continue;
    ids.push(tab.id);
    // A aba do cofre (FEAT-060) fecha, mas não deixa linha: o cofre não deixa rastro.
    if (!/^https?:/i.test(tab.url) || tab.url.length > MAX_SAVED_URL || isVault(tab.url)) continue;
    saved.push({
      url: tab.url,
      title: tab.title.slice(0, MAX_SAVED_TITLE),
      favicon: tab.favicon !== null && tab.favicon.length <= MAX_SAVED_FAVICON ? tab.favicon : null,
    });
  }
  return { ids, saved };
}
