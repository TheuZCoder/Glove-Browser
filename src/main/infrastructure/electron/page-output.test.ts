import { describe, expect, it, vi } from 'vitest';

const fromId = vi.fn();
vi.mock('electron', () => ({ webContents: { fromId } }));

const { outputPageOf, printPage, savePage } = await import('./page-output');

function page(url: string, destroyed = false) {
  return {
    print: vi.fn(),
    downloadURL: vi.fn(),
    getURL: () => url,
    isDestroyed: () => destroyed,
  };
}

describe('imprimir e salvar a página (FEAT-091)', () => {
  it('Ctrl+P abre o diálogo de impressão', () => {
    const target = page('https://a.test/');
    printPage(target);
    expect(target.print).toHaveBeenCalledOnce();
  });

  it('Ctrl+S baixa a página da web pelo gerenciador de downloads', () => {
    const target = page('https://a.test/artigo');
    savePage(target);
    expect(target.downloadURL).toHaveBeenCalledWith('https://a.test/artigo');
  });

  it('não salva página interna, nem age na página fechada', () => {
    const internal = page('glove://settings');
    savePage(internal);
    expect(internal.downloadURL).not.toHaveBeenCalled();
    const closed = page('https://a.test/', true);
    savePage(closed);
    printPage(closed);
    expect(closed.downloadURL).not.toHaveBeenCalled();
    expect(closed.print).not.toHaveBeenCalled();
  });

  it('sem conteúdo ativo, não há página', () => {
    expect(outputPageOf(null)).toBeNull();
    fromId.mockReturnValueOnce(undefined);
    expect(outputPageOf(7)).toBeNull();
    expect(fromId).toHaveBeenCalledWith(7);
  });
});
