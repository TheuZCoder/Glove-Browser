import { describe, expect, it } from 'vitest';
import { overlayOf, type OverlayReason } from './use-page-overlay';

const reasons = (...list: OverlayReason[]) => new Set(list);

describe('overlayOf', () => {
  it('sem motivo, a página fica inteira e na janela', () => {
    expect(overlayOf(reasons())).toEqual({ cover: false, beside: false });
  });

  it('painéis da barra ficam ao lado da página, sem cobri-la (FEAT-066)', () => {
    expect(overlayOf(reasons('panel'))).toEqual({ cover: false, beside: true });
    expect(overlayOf(reasons('downloads', 'popups'))).toEqual({ cover: false, beside: true });
  });

  it('diálogos, sugestões e páginas internas cobrem a página (BUG-001)', () => {
    expect(overlayOf(reasons('permission'))).toEqual({ cover: true, beside: false });
    expect(overlayOf(reasons('suggestions'))).toEqual({ cover: true, beside: false });
    expect(overlayOf(reasons('settings'))).toEqual({ cover: true, beside: false });
  });

  it('com os dois tipos abertos, cobre e mantém a faixa do painel', () => {
    expect(overlayOf(reasons('panel', 'permission'))).toEqual({ cover: true, beside: true });
  });
});
