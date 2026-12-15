import { describe, expect, it, vi } from 'vitest';
import type { PageMenuCommand } from '../../domain/page-menu/page-menu';
import { runPageMenuCommand, type MenuPage } from './page-menu';

vi.mock('electron', () => ({ clipboard: { writeText: vi.fn() }, Menu: {}, webContents: {} }));

function fakePage() {
  return {
    undo: vi.fn(),
    redo: vi.fn(),
    cut: vi.fn(),
    copy: vi.fn(),
    paste: vi.fn(),
    selectAll: vi.fn(),
    reload: vi.fn(),
    downloadURL: vi.fn(),
    copyImageAt: vi.fn(),
    navigationHistory: { goBack: vi.fn(), goForward: vi.fn() },
    print: vi.fn(),
    getURL: () => 'https://a.test/artigo',
    isDestroyed: () => false,
    replaceMisspelling: vi.fn(),
    session: { addWordToSpellCheckerDictionary: vi.fn() },
  };
}

const CLICK = {
  x: 10,
  y: 20,
  linkURL: 'https://a.test/artigo?utm_source=x&id=7',
  srcURL: 'https://a.test/foto.png',
  mediaType: 'image',
  selectionText: '  glove  ',
  isEditable: false,
  misspelledWord: 'navgador',
  editFlags: {
    canUndo: true,
    canRedo: true,
    canCut: true,
    canCopy: true,
    canPaste: true,
    canSelectAll: true,
  },
};

function run(command: PageMenuCommand, value?: string) {
  const page = fakePage();
  const actions = {
    openInBackground: vi.fn(),
    openInPrivateWindow: vi.fn(),
    openInTorWindow: vi.fn(),
    search: vi.fn(),
    hideElementAt: vi.fn(),
  };
  const writeText = vi.fn();
  runPageMenuCommand(
    value === undefined ? { command } : { command, value },
    CLICK,
    page as unknown as MenuPage,
    {
      ...actions,
      writeText,
    },
  );
  return { page, actions, writeText };
}

describe('runPageMenuCommand', () => {
  it('abre o link em segundo plano ou na janela privada', () => {
    expect(run('open-link-in-background').actions.openInBackground).toHaveBeenCalledWith(
      CLICK.linkURL,
    );
    expect(run('open-link-in-private-window').actions.openInPrivateWindow).toHaveBeenCalledWith(
      CLICK.linkURL,
    );
  });

  it('CA-02 (FEAT-138): leva o link clicado à janela Tor', () => {
    expect(run('open-link-in-tor-window').actions.openInTorWindow).toHaveBeenCalledWith(
      CLICK.linkURL,
    );
  });

  it('copia o link sem parâmetros de rastreio', () => {
    expect(run('copy-link').writeText).toHaveBeenCalledWith('https://a.test/artigo?id=7');
  });

  it('salva a imagem pelo gerenciador de downloads e copia a do ponto clicado', () => {
    expect(run('save-image').page.downloadURL).toHaveBeenCalledWith(CLICK.srcURL);
    expect(run('copy-image').page.copyImageAt).toHaveBeenCalledWith(10, 20);
    expect(run('copy-image-address').writeText).toHaveBeenCalledWith(CLICK.srcURL);
    expect(run('open-image-in-background').actions.openInBackground).toHaveBeenCalledWith(
      CLICK.srcURL,
    );
  });

  it('CA-03 (FEAT-164): abre em segundo plano o endereço que a regra preparou', () => {
    const { actions } = run('open-selection-address', 'https://exemplo.com/');
    expect(actions.openInBackground).toHaveBeenCalledWith('https://exemplo.com/');
    expect(run('open-selection-address').actions.openInBackground).not.toHaveBeenCalled();
  });

  it('pesquisa a seleção sem os espaços das pontas', () => {
    expect(run('search-selection').actions.search).toHaveBeenCalledWith('glove');
  });

  it.each([
    ['undo', 'undo'],
    ['redo', 'redo'],
    ['cut', 'cut'],
    ['copy', 'copy'],
    ['paste', 'paste'],
    ['select-all', 'selectAll'],
    ['reload', 'reload'],
  ] as const)('%s chama %s na página', (command, method) => {
    expect(run(command).page[method]).toHaveBeenCalled();
  });

  it('volta e avança no histórico da aba', () => {
    expect(run('go-back').page.navigationHistory.goBack).toHaveBeenCalled();
    expect(run('go-forward').page.navigationHistory.goForward).toHaveBeenCalled();
  });

  it('salva a página pelos downloads e abre a impressão (FEAT-091)', () => {
    expect(run('save-page').page.downloadURL).toHaveBeenCalledWith('https://a.test/artigo');
    expect(run('print-page').page.print).toHaveBeenCalled();
  });

  it('esconde o elemento no ponto clicado (FEAT-094)', () => {
    expect(run('hide-element').actions.hideElementAt).toHaveBeenCalledWith(10, 20);
  });

  it('troca a palavra errada pela sugestão e guarda a palavra no dicionário (FEAT-099)', () => {
    expect(run('replace-misspelling', 'navegador').page.replaceMisspelling).toHaveBeenCalledWith(
      'navegador',
    );
    expect(run('replace-misspelling').page.replaceMisspelling).not.toHaveBeenCalled();
    expect(
      run('add-to-dictionary').page.session.addWordToSpellCheckerDictionary,
    ).toHaveBeenCalledWith('navgador');
  });
});
