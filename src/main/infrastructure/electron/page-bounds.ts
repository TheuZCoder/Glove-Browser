import {
  chromeHeight,
  SIDE_PANEL_WIDTH,
  SPLIT_GAP,
  splitLeftWidth,
} from '../../../contracts/layout';

export type PageLayout = {
  /** Painel da barra aberto ao lado da página (FEAT-075). */
  sidePanelOpen: boolean;
  /** A página pediu tela cheia (vídeo em tela cheia): ela cobre a janela inteira (BUG-006). */
  fullscreen: boolean;
  /** Na tela dividida (FEAT-123), a metade da página e a proporção da metade da esquerda. */
  split?: { half: 'left' | 'right'; ratio: number } | undefined;
  /** Barra de favoritos ligada (FEAT-162): a página começa mais abaixo. */
  bookmarksBar?: boolean;
};

export type Bounds = { x: number; y: number; width: number; height: number };

/** Onde a página fica dentro da janela, a partir do tamanho do conteúdo da janela. */
export function pageBounds(width: number, height: number, layout: PageLayout): Bounds {
  if (layout.fullscreen) return { x: 0, y: 0, width, height };
  // Só muda a largura: a página refaz o layout uma vez e o vídeo segue tocando (FEAT-075).
  const sidePanel = layout.sidePanelOpen ? SIDE_PANEL_WIDTH : 0;
  const area = Math.max(0, width - sidePanel);
  const top = chromeHeight(layout.bookmarksBar ?? false);
  const full = { x: 0, y: top, width: area, height: Math.max(0, height - top) };
  if (!layout.split) return full;
  const left = splitLeftWidth(area, layout.split.ratio);
  if (layout.split.half === 'left') return { ...full, width: left };
  const x = Math.min(area, left + SPLIT_GAP);
  return { ...full, x, width: area - x };
}
