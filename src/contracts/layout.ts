/**
 * Alturas da moldura do navegador, em pixels. Fonte única para o principal (posição das abas web)
 * e para a UI (variáveis CSS), evitando a constante duplicada do MVP.
 */
export const TAB_STRIP_HEIGHT = 44;
export const TOOLBAR_HEIGHT = 64;
export const CHROME_HEIGHT = TAB_STRIP_HEIGHT + TOOLBAR_HEIGHT;
/**
 * Faixa à direita da página reservada aos painéis da barra (FEAT-075): com um deles aberto, a
 * página encolhe por essa largura e continua rodando ao lado do painel.
 */
export const SIDE_PANEL_WIDTH = 336;
