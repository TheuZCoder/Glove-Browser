import { describe, expect, it } from 'vitest';
import { CHROME_HEIGHT, SIDE_PANEL_WIDTH } from '../../../contracts/layout';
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
});
