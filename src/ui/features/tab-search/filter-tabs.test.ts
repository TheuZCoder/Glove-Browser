import { describe, expect, it } from 'vitest';
import { filterTabs, selectionAfterRemoval, stepSelection } from './filter-tabs';

const tab = (title: string, url: string, isNewTab = false) => ({ title, url, isNewTab });

describe('filterTabs (FEAT-106)', () => {
  const tabs = [
    tab('Configurações da conta', 'https://mail.example.com/settings'),
    tab('Notícias do dia', 'https://jornal.example.org/hoje'),
    tab('', '', true),
    tab('Receita de bolo', 'https://receitas.test/bolo'),
  ];

  it('CA-02: acha pelo título, sem ligar para acento nem maiúscula', () => {
    expect(filterTabs(tabs, 'configuracoes').map((t) => t.title)).toEqual([
      'Configurações da conta',
    ]);
    expect(filterTabs(tabs, 'NOTÍCIAS')).toHaveLength(1);
  });

  it('CA-02: acha pelo endereço, e todas as palavras precisam estar', () => {
    expect(filterTabs(tabs, 'jornal hoje')).toHaveLength(1);
    expect(filterTabs(tabs, 'jornal bolo')).toHaveLength(0);
  });

  it('CA-01: sem texto, todas menos a nova guia, na ordem da faixa', () => {
    expect(filterTabs(tabs, '  ').map((t) => t.title)).toEqual([
      'Configurações da conta',
      'Notícias do dia',
      'Receita de bolo',
    ]);
  });
});

describe('stepSelection (FEAT-106)', () => {
  it('as setas dão a volta nas pontas', () => {
    expect(stepSelection(-1, 1, 3)).toBe(0);
    expect(stepSelection(-1, -1, 3)).toBe(2);
    expect(stepSelection(2, 1, 3)).toBe(0);
    expect(stepSelection(0, -1, 3)).toBe(2);
    expect(stepSelection(0, 1, 0)).toBe(-1);
  });
});

describe('selectionAfterRemoval (FEAT-130)', () => {
  it('CA-03: fica no item que veio para o lugar, no último se era o fim, -1 sem itens', () => {
    expect(selectionAfterRemoval(0, 3)).toBe(0);
    expect(selectionAfterRemoval(1, 3)).toBe(1);
    expect(selectionAfterRemoval(2, 3)).toBe(1);
    expect(selectionAfterRemoval(0, 1)).toBe(-1);
  });
});
