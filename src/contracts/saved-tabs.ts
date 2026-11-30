/** Abas guardadas numa lista (FEAT-120): saem da barra e da memória, ficam numa linha cada. */
export type SavedTab = {
  id: number;
  url: string;
  title: string;
  /** Ícone já reduzido, em `data:` (FEAT-089); `null` sem ícone. */
  favicon: string | null;
};

/** Um "Guardar as abas" de uma vez. */
export type SavedTabGroup = {
  id: number;
  /** Quando foi guardado (ms desde 1970). */
  savedAt: number;
  tabs: SavedTab[];
};

export type SavedTabsResult = { saved: number };
