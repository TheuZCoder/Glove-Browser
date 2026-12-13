import { describe, expect, it, vi } from 'vitest';
import { MAX_SUGGESTIONS, type AddressSuggestion } from '../../contracts/suggestions';
import { suggestAddresses } from './address-suggestions';

const page = (n: number) => ({ url: `https://p${String(n)}.example/`, title: `P${String(n)}` });

describe('suggestAddresses', () => {
  it('favoritos primeiro, depois o histórico, sem repetir endereço', () => {
    const bookmarks = { suggest: vi.fn(() => [page(1)]) };
    const history = { suggest: vi.fn(() => [page(1), page(2)]) };
    expect(suggestAddresses('  p ', { bookmarks, history })).toEqual([
      { ...page(1), source: 'bookmark', completion: 'p1.example' },
      { ...page(2), source: 'history' },
    ]);
    expect(bookmarks.suggest).toHaveBeenCalledWith('p', MAX_SUGGESTIONS);
  });

  it('FEAT-117: o atalho de busca vem primeiro, com o termo e o nome do site', () => {
    const history = { suggest: vi.fn(() => [page(1)]) };
    const [first, second] = suggestAddresses('w gato', { bookmarks: null, history });
    expect(first).toEqual({
      url: 'https://pt.wikipedia.org/w/index.php?search=gato',
      title: 'gato',
      source: 'shortcut',
      name: 'Wikipédia',
    });
    expect(second?.source).toBe('history');
  });

  it('para no limite e não consulta o histórico se os favoritos bastam', () => {
    const many = Array.from({ length: 10 }, (_, n) => page(n));
    const history = { suggest: vi.fn(() => many) };
    expect(suggestAddresses('p', { bookmarks: { suggest: () => many }, history })).toHaveLength(
      MAX_SUGGESTIONS,
    );
    expect(history.suggest).not.toHaveBeenCalled();
  });

  it('texto vazio ou longo demais não consulta nada', () => {
    const history = { suggest: vi.fn(() => [page(1)]) };
    expect(suggestAddresses('   ', { bookmarks: null, history })).toEqual([]);
    expect(suggestAddresses('x'.repeat(201), { bookmarks: null, history })).toEqual([]);
    expect(history.suggest).not.toHaveBeenCalled();
  });

  it('funciona sem histórico nem favoritos (arquivos que não abriram)', () => {
    expect(suggestAddresses('p', { bookmarks: null, history: null })).toEqual([]);
  });

  it('FEAT-088: a aba aberta com o site vem primeiro e tira a repetição do histórico', () => {
    const history = { suggest: vi.fn(() => [page(1), page(2)]) };
    const openTabs = [
      { id: 7, ...page(1) },
      { id: 8, url: 'https://outro.example/', title: 'Outro' },
    ];
    expect(suggestAddresses('P1', { bookmarks: null, history, openTabs })).toEqual([
      { ...page(1), source: 'tab', tabId: 7, completion: 'p1.example' },
      { ...page(2), source: 'history' },
    ]);
  });

  it('FEAT-088: no máximo duas abas, achadas pelo título ou endereço, sem caixa', () => {
    const openTabs = [1, 2, 3].map((n) => ({ id: n, ...page(n) }));
    const result = suggestAddresses('EXAMPLE', { bookmarks: null, history: null, openTabs });
    expect(result.map((suggestion) => suggestion.source)).toEqual(['tab', 'tab']);
  });

  describe('FEAT-100 §5.2: aviso de domínio disfarçado nas sugestões', () => {
    const fake = { url: 'https://xn--80ak6aa92e.com/entrar', title: 'Apple' }; // аррӏе.com
    const warning = { shown: 'аррӏе.com', looksLike: 'apple.com' };

    it('CA-08: histórico, favorito e aba disfarçados levam o aviso; o comum não', () => {
      const real = { url: 'https://apple.com/', title: 'Apple' };
      const mixed = { url: 'https://www.xn--pple-43d.com/', title: 'Apple' }; // www.аpple.com
      const result = suggestAddresses('apple', {
        bookmarks: { suggest: () => [mixed] },
        history: { suggest: () => [fake, real] },
        openTabs: [{ id: 3, url: 'https://xn--80ak6aa92e.com/conta', title: 'Apple' }],
      });
      expect(result).toEqual([
        {
          url: 'https://xn--80ak6aa92e.com/conta',
          title: 'Apple',
          source: 'tab',
          tabId: 3,
          lookalike: warning,
        },
        {
          ...mixed,
          source: 'bookmark',
          lookalike: { shown: 'www.аpple.com', looksLike: 'www.apple.com' },
        },
        { ...fake, source: 'history', lookalike: warning },
        // FEAT-154: só o verdadeiro completa a barra; os disfarçados ficam de fora.
        { ...real, source: 'history', completion: 'apple.com' },
      ]);
    });

    it('CA-08: nome internacional legítimo não avisa', () => {
      const munich = { url: 'https://xn--mnchen-3ya.de/', title: 'München' };
      const [suggestion] = suggestAddresses('m', {
        bookmarks: null,
        history: { suggest: () => [munich] },
      });
      expect(suggestion).toEqual({ ...munich, source: 'history', completion: 'münchen.de' });
    });

    it('o atalho de busca não passa pela regra', () => {
      const [shortcut] = suggestAddresses('w xn--80ak6aa92e', { bookmarks: null, history: null });
      expect(shortcut?.source).toBe('shortcut');
      expect(shortcut).not.toHaveProperty('lookalike');
    });
  });
});

describe('suggestAddresses: completar o domínio (FEAT-154)', () => {
  const site = (url: string) => ({ url, title: url });
  const completionOf = (suggestion: AddressSuggestion | undefined) =>
    suggestion && suggestion.source !== 'shortcut' ? suggestion.completion : undefined;

  it('marca só a primeira sugestão cujo domínio começa com o texto', () => {
    const history = {
      suggest: vi.fn(() => [
        site('https://example.com/?q=git'),
        site('https://github.com/glove'),
        site('https://gitlab.com/'),
      ]),
    };
    const result = suggestAddresses('git', { bookmarks: null, history });
    expect(result.map(completionOf)).toEqual([undefined, 'github.com', undefined]);
  });

  it('endereço disfarçado nunca completa; a próxima sugestão que serve completa', () => {
    // "аррӏе.com" em cirílico imita "apple.com".
    const history = {
      suggest: vi.fn(() => [site('https://xn--80ak6aa92e.com/'), site('https://apps.example/')]),
    };
    const [fake, real] = suggestAddresses('xn--80', { bookmarks: null, history });
    expect(fake?.source !== 'shortcut' && fake?.lookalike).toBeTruthy();
    expect(completionOf(fake)).toBeUndefined();
    expect(completionOf(real)).toBeUndefined();
    const [, apps] = suggestAddresses('app', { bookmarks: null, history });
    expect(completionOf(apps)).toBe('apps.example');
  });

  it('com atalho de busca não completa nada', () => {
    const history = { suggest: vi.fn(() => [site('https://www.wikipedia.org/')]) };
    const result = suggestAddresses('w gato', { bookmarks: null, history });
    expect(result.map(completionOf).filter(Boolean)).toEqual([]);
  });
});
