import { describe, expect, it } from 'vitest';
import {
  linkMenuItems,
  pageMenuEntries,
  selectionPreview,
  type PageMenuContext,
  type PageMenuEntry,
  type PageMenuTarget,
} from './page-menu';

const NO_EDIT = {
  canUndo: false,
  canRedo: false,
  canCut: false,
  canCopy: false,
  canPaste: false,
  canSelectAll: false,
};

function target(overrides: Partial<PageMenuTarget> = {}): PageMenuTarget {
  return {
    linkURL: '',
    srcURL: '',
    mediaType: 'none',
    selectionText: '',
    isEditable: false,
    editFlags: NO_EDIT,
    ...overrides,
  };
}

const CONTEXT: PageMenuContext = {
  canGoBack: true,
  canGoForward: false,
  offersPrivateWindow: true,
  offersTorWindow: false,
  canHideElements: false,
  canCapture: false,
  searchEngineName: 'DuckDuckGo',
};

function commands(entries: PageMenuEntry[]): (string | null)[] {
  return entries.map((entry) => entry?.command ?? null);
}

describe('pageMenuEntries', () => {
  it('num lugar vazio, oferece voltar, avançar e recarregar, e depois salvar e imprimir', () => {
    const entries = pageMenuEntries(target(), CONTEXT);
    expect(entries.map((entry) => entry?.command ?? null)).toEqual([
      'go-back',
      'go-forward',
      'reload',
      null,
      'save-page',
      'print-page',
    ]);
    expect(entries.slice(0, 3).map((entry) => entry?.enabled)).toEqual([true, false, true]);
  });

  it('numa página da web fora do cofre, oferece as duas capturas junto de salvar e imprimir', () => {
    const entries = pageMenuEntries(target(), { ...CONTEXT, canCapture: true });
    expect(commands(entries).slice(4)).toEqual([
      'save-page',
      'print-page',
      'capture-visible',
      'capture-full',
    ]);
  });

  it('num link da web, abre em nova aba, em janela privada ou copia', () => {
    expect(commands(pageMenuEntries(target({ linkURL: 'https://a.test/x' }), CONTEXT))).toEqual([
      'open-link-in-background',
      'open-link-in-private-window',
      'copy-link',
    ]);
  });

  it('não oferece janela privada fora da janela normal (Tor e privada)', () => {
    const entries = pageMenuEntries(target({ linkURL: 'https://a.test/' }), {
      ...CONTEXT,
      offersPrivateWindow: false,
    });
    expect(commands(entries)).toEqual(['open-link-in-background', 'copy-link']);
  });

  it('CA-01 (FEAT-138): na janela normal, oferece também a janela Tor, depois da privada', () => {
    const entries = pageMenuEntries(target({ linkURL: 'https://a.test/x' }), {
      ...CONTEXT,
      offersTorWindow: true,
    });
    expect(commands(entries)).toEqual([
      'open-link-in-background',
      'open-link-in-private-window',
      'open-link-in-tor-window',
      'copy-link',
    ]);
    expect(entries[2]?.label).toBe('Abrir link na janela Tor');
  });

  it('CA-01 (FEAT-138): na janela privada, oferece a Tor sem oferecer outra privada', () => {
    const entries = pageMenuEntries(target({ linkURL: 'https://a.test/' }), {
      ...CONTEXT,
      offersPrivateWindow: false,
      offersTorWindow: true,
    });
    expect(commands(entries)).toEqual([
      'open-link-in-background',
      'open-link-in-tor-window',
      'copy-link',
    ]);
  });

  it('CA-04 (FEAT-138): um link que não é da web não vai ao Tor', () => {
    const entries = pageMenuEntries(target({ linkURL: 'mailto:a@b.test' }), {
      ...CONTEXT,
      offersTorWindow: true,
    });
    expect(commands(entries)).toEqual(['copy-link']);
  });

  it('num link que não é da web (mailto:), só copia o endereço', () => {
    expect(commands(pageMenuEntries(target({ linkURL: 'mailto:a@b.test' }), CONTEXT))).toEqual([
      'copy-link',
    ]);
  });

  it('numa imagem dentro de um link, mostra os dois grupos separados', () => {
    const entries = pageMenuEntries(
      target({ linkURL: 'https://a.test/', mediaType: 'image', srcURL: 'https://a.test/i.png' }),
      CONTEXT,
    );
    expect(commands(entries)).toEqual([
      'open-link-in-background',
      'open-link-in-private-window',
      'copy-link',
      null,
      'open-image-in-background',
      'save-image',
      'copy-image',
      'copy-image-address',
    ]);
  });

  it('numa imagem data:, salva e copia, sem abrir nem copiar o endereço', () => {
    const entries = pageMenuEntries(
      target({ mediaType: 'image', srcURL: 'data:image/png;base64,AA' }),
      CONTEXT,
    );
    expect(commands(entries)).toEqual(['save-image', 'copy-image']);
  });

  it('num campo editável, os itens de edição seguem o que o campo permite', () => {
    const entries = pageMenuEntries(
      target({ isEditable: true, editFlags: { ...NO_EDIT, canPaste: true, canSelectAll: true } }),
      CONTEXT,
    );
    expect(commands(entries)).toEqual(['undo', 'redo', 'cut', 'copy', 'paste', 'select-all']);
    expect(entries.filter((entry) => entry?.enabled).map((entry) => entry?.command)).toEqual([
      'paste',
      'select-all',
    ]);
  });

  it('com texto selecionado, copia e pesquisa no buscador escolhido', () => {
    const entries = pageMenuEntries(target({ selectionText: '  navegador\n leve ' }), CONTEXT);
    expect(commands(entries)).toEqual(['copy', 'search-selection']);
    expect(entries[1]?.label).toBe('Pesquisar "navegador leve" no DuckDuckGo');
  });

  it('com texto selecionado num campo, não repete o "Copiar"', () => {
    const entries = pageMenuEntries(target({ isEditable: true, selectionText: 'oi' }), CONTEXT);
    expect(commands(entries).filter((command) => command === 'copy')).toHaveLength(1);
    expect(commands(entries).at(-1)).toBe('search-selection');
  });

  it('CA-01 (FEAT-164): endereço escrito como texto ganha "Abrir … em nova aba" primeiro', () => {
    const entries = pageMenuEntries(target({ selectionText: '(exemplo.com/preços).' }), CONTEXT);
    expect(commands(entries)).toEqual(['open-selection-address', 'copy', 'search-selection']);
    expect(entries[0]).toEqual({
      command: 'open-selection-address',
      label: 'Abrir "(exemplo.com/preços)." em nova aba',
      enabled: true,
      value: 'https://exemplo.com/pre%C3%A7os',
    });
  });

  it('CA-04 (FEAT-164): texto comum, nome de arquivo e seleção dentro de link não ganham o item', () => {
    for (const selectionText of ['navegador leve', 'package.json', 'javascript:alert(1)']) {
      const entries = pageMenuEntries(target({ selectionText }), CONTEXT);
      expect(commands(entries)).not.toContain('open-selection-address');
    }
    const inLink = pageMenuEntries(
      target({ selectionText: 'exemplo.com', linkURL: 'https://outro.test/' }),
      CONTEXT,
    );
    expect(commands(inLink)).not.toContain('open-selection-address');
  });

  it('CA-05 (FEAT-164): num campo, o item vem antes da pesquisa, sem repetir o "Copiar"', () => {
    const entries = pageMenuEntries(
      target({ isEditable: true, selectionText: 'exemplo.com' }),
      CONTEXT,
    );
    expect(commands(entries).slice(-2)).toEqual(['open-selection-address', 'search-selection']);
  });
});

describe('selectionPreview', () => {
  it('encurta seleção longa com reticências', () => {
    expect(selectionPreview('a'.repeat(30))).toBe(`${'a'.repeat(24)}…`);
  });

  it('seleção só de espaços fica vazia', () => {
    expect(selectionPreview(' \n\t ')).toBe('');
  });

  it('"Esconder este elemento" vem por último, fora dos campos de texto (FEAT-094)', () => {
    const allowed = { ...CONTEXT, canHideElements: true };
    expect(commands(pageMenuEntries(target(), allowed)).at(-1)).toBe('hide-element');
    expect(
      commands(
        pageMenuEntries(target({ srcURL: 'https://a.test/i.png', mediaType: 'image' }), allowed),
      ).at(-1),
    ).toBe('hide-element');
    expect(commands(pageMenuEntries(target({ isEditable: true }), allowed))).not.toContain(
      'hide-element',
    );
    expect(commands(pageMenuEntries(target(), CONTEXT))).not.toContain('hide-element');
  });

  it('no campo com palavra errada, as sugestões vêm primeiro (FEAT-099)', () => {
    const entries = pageMenuEntries(
      target({
        isEditable: true,
        misspelledWord: 'navgador',
        dictionarySuggestions: ['navegador', 'navegadora', 'a', 'b', 'c', 'd'],
      }),
      CONTEXT,
    );
    expect(entries.slice(0, 7).map((entry) => entry?.label ?? null)).toEqual([
      'navegador',
      'navegadora',
      'a',
      'b',
      'c',
      'Adicionar "navgador" ao dicionário',
      null,
    ]);
    expect(entries[0]).toMatchObject({ command: 'replace-misspelling', value: 'navegador' });
  });

  it('sem sugestões, avisa; fora de campo ou sem palavra errada, nada do corretor', () => {
    const none = pageMenuEntries(target({ isEditable: true, misspelledWord: 'xkq' }), CONTEXT);
    expect(none[0]).toMatchObject({ label: 'Sem sugestões', enabled: false });
    for (const clicked of [
      target({ misspelledWord: 'xkq' }),
      target({ isEditable: true, misspelledWord: '' }),
    ]) {
      expect(commands(pageMenuEntries(clicked, CONTEXT))).not.toContain('add-to-dictionary');
    }
  });
});

describe('linkMenuItems (FEAT-141)', () => {
  const labels = (url: string, offersPrivateWindow: boolean, offersTorWindow: boolean) =>
    linkMenuItems(url, { offersPrivateWindow, offersTorWindow }).map((entry) => entry.label);

  it('na janela normal, nova aba, janela privada, janela Tor e copiar (CA-01)', () => {
    expect(labels('https://a.test/', true, true)).toEqual([
      'Abrir link em nova aba',
      'Abrir link em janela privada',
      'Abrir link na janela Tor',
      'Copiar endereço do link',
    ]);
  });

  it('a privada não oferece outra privada; a Tor não oferece privada nem Tor (CA-02)', () => {
    expect(labels('https://a.test/', false, true)).not.toContain('Abrir link em janela privada');
    expect(labels('https://a.test/', false, true)).toContain('Abrir link na janela Tor');
    expect(labels('http://a.test/', false, false)).toEqual([
      'Abrir link em nova aba',
      'Copiar endereço do link',
    ]);
  });

  it('fora de http(s), só copiar; sem endereço, nada (CA-03)', () => {
    expect(labels('file:///C:/a.html', true, true)).toEqual(['Copiar endereço do link']);
    expect(labels('', true, true)).toEqual([]);
  });
});
