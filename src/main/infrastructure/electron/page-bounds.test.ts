import { describe, expect, it } from 'vitest';
import { BOOKMARKS_BAR_HEIGHT, CHROME_HEIGHT, SIDE_PANEL_WIDTH } from '../../../contracts/layout';
import { pageBounds } from './page-bounds';

describe('pageBounds', () => {
  it('põe a página abaixo da barra, na largura da janela', () => {
    expect(pageBounds(1000, 700, { sidePanelOpen: false, fullscreen: false })).toEqual({
      x: 0,
      y: CHROME_HEIGHT,
      width: 1000,
      height: 700 - CHROME_HEIGHT,
    });
  });

  it('com a barra de favoritos, a página desce a altura dela (FEAT-162, CA-02)', () => {
    expect(
      pageBounds(1000, 700, { sidePanelOpen: false, fullscreen: false, bookmarksBar: true }),
    ).toEqual({
      x: 0,
      y: CHROME_HEIGHT + BOOKMARKS_BAR_HEIGHT,
      width: 1000,
      height: 700 - CHROME_HEIGHT - BOOKMARKS_BAR_HEIGHT,
    });
  });

  it('em tela cheia a barra de favoritos não conta (FEAT-162)', () => {
    const layout = { sidePanelOpen: false, fullscreen: true, bookmarksBar: true };
    expect(pageBounds(800, 600, layout).y).toBe(0);
  });

  it('encolhe a largura com o painel aberto', () => {
    expect(pageBounds(1000, 700, { sidePanelOpen: true, fullscreen: false }).width).toBe(
      1000 - SIDE_PANEL_WIDTH,
    );
  });

  it('em tela cheia cobre a janela inteira, mesmo com o painel aberto (BUG-006)', () => {
    expect(pageBounds(1920, 1080, { sidePanelOpen: true, fullscreen: true })).toEqual({
      x: 0,
      y: 0,
      width: 1920,
      height: 1080,
    });
  });

  it('nunca dá tamanho negativo numa janela menor que a barra', () => {
    const bounds = pageBounds(10, 10, { sidePanelOpen: true, fullscreen: false });
    expect(bounds.width).toBe(0);
    expect(bounds.height).toBe(0);
  });

  it('na tela dividida, cada página fica com a sua parte e sobra o vão da divisória (FEAT-123)', () => {
    const layout = { sidePanelOpen: false, fullscreen: false };
    const left = pageBounds(1008, 700, { ...layout, split: { half: 'left', ratio: 0.5 } });
    const right = pageBounds(1008, 700, { ...layout, split: { half: 'right', ratio: 0.5 } });
    expect(left).toMatchObject({ x: 0, width: 500 });
    expect(right).toMatchObject({ x: 508, width: 500 });
    // A proporção fica entre 20% e 80%.
    expect(pageBounds(1008, 700, { ...layout, split: { half: 'left', ratio: 0.01 } }).width).toBe(
      200,
    );
  });

  it('a tela cheia ganha da divisão', () => {
    expect(
      pageBounds(1000, 700, {
        sidePanelOpen: false,
        fullscreen: true,
        split: { half: 'right', ratio: 0.5 },
      }),
    ).toEqual({ x: 0, y: 0, width: 1000, height: 700 });
  });
});
