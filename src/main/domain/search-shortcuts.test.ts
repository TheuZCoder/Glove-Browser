import { describe, expect, it } from 'vitest';
import { MAX_SEARCH_SHORTCUTS } from '../../contracts/search-shortcuts';
import { normalizeSearchShortcuts, searchShortcutOf, shortcutSearch } from './search-shortcuts';

const DICT = { keyword: 'dic', name: 'Dicio', url: 'https://www.dicio.com.br/pesquisa.php?q=%s' };

describe('shortcutSearch (FEAT-117)', () => {
  it('"w gato" busca na Wikipédia, com o termo codificado', () => {
    expect(shortcutSearch('  W  gato preto ')?.url).toBe(
      'https://pt.wikipedia.org/w/index.php?search=gato%20preto',
    );
    expect(shortcutSearch('yt a&b')?.url).toBe(
      'https://www.youtube.com/results?search_query=a%26b',
    );
  });

  it('sem termo, palavra desconhecida ou texto comum: não é atalho', () => {
    expect(shortcutSearch('w')).toBeNull();
    expect(shortcutSearch('w   ')).toBeNull();
    expect(shortcutSearch('gato preto')).toBeNull();
    expect(shortcutSearch('example.com')).toBeNull();
  });

  it('o atalho do usuário vale, e por cima do pronto com a mesma palavra', () => {
    expect(shortcutSearch('dic casa', [DICT])?.url).toBe(
      'https://www.dicio.com.br/pesquisa.php?q=casa',
    );
    const mine = { ...DICT, keyword: 'w' };
    expect(shortcutSearch('w casa', [mine])?.shortcut.name).toBe('Dicio');
  });
});

describe('atalhos salvos (FEAT-117)', () => {
  it('aceita e normaliza um atalho válido', () => {
    expect(searchShortcutOf({ keyword: ' DIC ', name: ' Dicio ', url: DICT.url })).toEqual(DICT);
  });

  it('recusa palavra, nome ou endereço ruins', () => {
    expect(searchShortcutOf({ ...DICT, keyword: 'com espaço' })).toBeNull();
    expect(searchShortcutOf({ ...DICT, keyword: 'ação' })).toBeNull();
    expect(searchShortcutOf({ ...DICT, name: '' })).toBeNull();
    expect(searchShortcutOf({ ...DICT, url: 'https://sem-termo.example/' })).toBeNull();
    expect(searchShortcutOf({ ...DICT, url: 'javascript:alert(%s)' })).toBeNull();
    expect(searchShortcutOf({ ...DICT, url: 'file:///%s' })).toBeNull();
    expect(searchShortcutOf('dic')).toBeNull();
  });

  it('descarta inválidos, repetidos e o que passa do limite', () => {
    const many = Array.from({ length: MAX_SEARCH_SHORTCUTS + 5 }, (_, index) => ({
      ...DICT,
      keyword: `k${String(index)}`,
    }));
    expect(normalizeSearchShortcuts([DICT, { ...DICT, name: 'Outro' }, null])).toEqual([DICT]);
    expect(normalizeSearchShortcuts(many)).toHaveLength(MAX_SEARCH_SHORTCUTS);
    expect(normalizeSearchShortcuts('x')).toEqual([]);
  });
});
