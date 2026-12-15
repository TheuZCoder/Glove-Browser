/**
 * Alturas da moldura do navegador, em pixels. Fonte única para o principal (posição das abas web)
 * e para a UI (variáveis CSS), evitando a constante duplicada do MVP.
 */
export const TAB_STRIP_HEIGHT = 44;
export const TOOLBAR_HEIGHT = 64;
export const CHROME_HEIGHT = TAB_STRIP_HEIGHT + TOOLBAR_HEIGHT;
/** Barra de favoritos (FEAT-162), abaixo da barra de endereço quando ligada. */
export const BOOKMARKS_BAR_HEIGHT = 32;

/** Altura da moldura acima da página: com a barra de favoritos, ela desce junto. */
export function chromeHeight(bookmarksBar: boolean): number {
  return CHROME_HEIGHT + (bookmarksBar ? BOOKMARKS_BAR_HEIGHT : 0);
}
/**
 * Faixa à direita da página reservada aos painéis da barra (FEAT-075): com um deles aberto, a
 * página encolhe por essa largura e continua rodando ao lado do painel.
 */
export const SIDE_PANEL_WIDTH = 336;
/** Vão entre as duas páginas da tela dividida (FEAT-123), onde a UI desenha a divisória. */
export const SPLIT_GAP = 8;
/** A divisória não deixa nenhuma das metades com menos que isto da largura. */
export const MIN_SPLIT_RATIO = 0.2;
export const MAX_SPLIT_RATIO = 0.8;

/** A proporção da metade da esquerda, sempre entre os limites. */
export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return 0.5;
  return Math.min(MAX_SPLIT_RATIO, Math.max(MIN_SPLIT_RATIO, ratio));
}

/** Largura da metade da esquerda, dada a largura da área das páginas. */
export function splitLeftWidth(width: number, ratio: number): number {
  return Math.max(0, Math.round((width - SPLIT_GAP) * clampSplitRatio(ratio)));
}
