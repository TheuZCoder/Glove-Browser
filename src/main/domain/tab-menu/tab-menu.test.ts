import { describe, expect, it } from 'vitest';
import { tabMenuEntries, tabsToClose, type TabMenuTab } from './tab-menu';

const tab = (id: number, extra: Partial<TabMenuTab> = {}): TabMenuTab => ({
  id,
  pinned: false,
  muted: false,
  isNewTab: false,
  ...extra,
});

describe('tabsToClose (FEAT-090)', () => {
  const tabs = [tab(1, { pinned: true }), tab(2), tab(3), tab(4)];

  it('"outras" leva todas menos a clicada e as fixadas', () => {
    expect(tabsToClose(tabs, 3, 'others')).toEqual([2, 4]);
  });

  it('"à direita" leva só as que vêm depois', () => {
    expect(tabsToClose(tabs, 2, 'right')).toEqual([3, 4]);
    expect(tabsToClose(tabs, 4, 'right')).toEqual([]);
  });

  it('aba que não existe não leva nada', () => {
    expect(tabsToClose(tabs, 9, 'others')).toEqual([]);
  });
});

describe('tabMenuEntries (FEAT-090)', () => {
  const labels = (entries: ReturnType<typeof tabMenuEntries>) =>
    entries.map((entry) => entry && `${entry.label}${entry.enabled ? '' : ' (off)'}`);

  it('aba comum com outras ao lado', () => {
    expect(labels(tabMenuEntries([tab(1), tab(2)], 1, false))).toEqual([
      'Recarregar',
      'Duplicar',
      'Fixar aba',
      'Silenciar site',
      null,
      'Fechar aba',
      'Fechar outras abas',
      'Fechar abas à direita',
      null,
      'Reabrir aba fechada (off)',
    ]);
  });

  it('fixada e silenciada trocam o texto; sozinha, não fecha outras', () => {
    const entries = labels(tabMenuEntries([tab(1, { pinned: true, muted: true })], 1, true));
    expect(entries).toContain('Soltar aba');
    expect(entries).toContain('Devolver o som do site');
    expect(entries).toContain('Fechar outras abas (off)');
    expect(entries).toContain('Reabrir aba fechada');
  });

  it('nova guia não fixa, não duplica nem recarrega', () => {
    const entries = labels(tabMenuEntries([tab(1, { isNewTab: true })], 1, false));
    expect(entries.slice(0, 4)).toEqual([
      'Recarregar (off)',
      'Duplicar (off)',
      'Fixar aba (off)',
      'Silenciar site (off)',
    ]);
  });

  it('aba que fechou não tem menu', () => {
    expect(tabMenuEntries([tab(1)], 2, false)).toEqual([]);
  });
});
