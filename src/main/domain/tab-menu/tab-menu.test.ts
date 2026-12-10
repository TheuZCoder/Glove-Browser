import { describe, expect, it } from 'vitest';
import {
  RECENTLY_CLOSED_IN_MENU,
  closedWindowLabel,
  recentlyClosedItems,
  recentlyClosedWindowItems,
  recentlyClosedLabel,
  tabMenuEntries,
  tabsToClose,
  type TabMenuTab,
} from './tab-menu';

const tab = (id: number, extra: Partial<TabMenuTab> = {}): TabMenuTab => ({
  id,
  pinned: false,
  muted: false,
  isNewTab: false,
  isSuspended: false,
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
  const menu = (tabs: TabMenuTab[], id: number, canReopenClosed = false, activeId = 1) =>
    tabMenuEntries(tabs, id, { canReopenClosed, activeId });
  const labels = (entries: ReturnType<typeof tabMenuEntries>) =>
    entries.map((entry) => entry && `${entry.label}${entry.enabled ? '' : ' (off)'}`);

  it('aba comum com outras ao lado', () => {
    expect(labels(menu([tab(1), tab(2)], 1))).toEqual([
      'Recarregar',
      'Duplicar',
      'Fixar aba',
      'Silenciar site',
      'Suspender (libera a memória) (off)',
      'Dividir com a aba ativa (Ctrl+clique) (off)',
      null,
      'Fechar aba',
      'Fechar outras abas',
      'Fechar abas à direita',
      null,
      'Reabrir aba fechada (Ctrl+Shift+T) (off)',
    ]);
  });

  it('fixada e silenciada trocam o texto; sozinha, não fecha outras', () => {
    const entries = labels(menu([tab(1, { pinned: true, muted: true })], 1, true));
    expect(entries).toContain('Soltar aba');
    expect(entries).toContain('Devolver o som do site');
    expect(entries).toContain('Fechar outras abas (off)');
    expect(entries).toContain('Reabrir aba fechada (Ctrl+Shift+T)');
  });

  it('nova guia não fixa, não duplica nem recarrega', () => {
    const entries = labels(menu([tab(1, { isNewTab: true })], 1));
    expect(entries.slice(0, 5)).toEqual([
      'Recarregar (off)',
      'Duplicar (off)',
      'Fixar aba (off)',
      'Silenciar site (off)',
      'Suspender (libera a memória) (off)',
    ]);
  });

  it('aba que fechou não tem menu', () => {
    expect(menu([tab(1)], 2)).toEqual([]);
  });

  it('FEAT-118: suspende a aba de fundo com página, não a ativa nem a já suspensa', () => {
    const tabs = [tab(1), tab(2), tab(3, { isSuspended: true })];
    const suspend = (id: number) =>
      menu(tabs, id).find((entry) => entry?.command === 'suspend')?.enabled;
    expect(suspend(1)).toBe(false);
    expect(suspend(2)).toBe(true);
    expect(suspend(3)).toBe(false);
  });

  it('FEAT-123: outra aba divide com a ativa; uma das metades desfaz', () => {
    const tabs = [tab(1), tab(2), tab(3)];
    expect(labels(menu(tabs, 2))).toContain('Dividir com a aba ativa (Ctrl+clique)');
    const split = { canReopenClosed: false, activeId: 1, splitIds: [1, 2] };
    expect(labels(tabMenuEntries(tabs, 2, split))).toContain('Desfazer divisão');
    expect(labels(tabMenuEntries(tabs, 1, split))).toContain('Desfazer divisão');
    expect(labels(tabMenuEntries(tabs, 3, split))).toContain(
      'Dividir com a aba ativa (Ctrl+clique)',
    );
  });
});

describe('abas fechadas recentemente (FEAT-147)', () => {
  it('o título numa linha; sem título, o site', () => {
    expect(recentlyClosedLabel({ title: '  Gatos\n pretos ', url: 'https://a.example/x' })).toBe(
      'Gatos pretos',
    );
    expect(recentlyClosedLabel({ title: '', url: 'https://a.example/x?y=1' })).toBe('a.example');
    expect(recentlyClosedLabel({ title: ' ', url: 'nada' })).toBe('nada');
  });

  it('título longo é cortado e o & aparece como está no menu nativo', () => {
    const label = recentlyClosedLabel({ title: 'x'.repeat(80), url: 'https://a.example/' });
    expect(label).toHaveLength(60);
    expect(label.endsWith('…')).toBe(true);
    expect(recentlyClosedLabel({ title: 'Tom & Jerry', url: 'https://a.example/' })).toBe(
      'Tom && Jerry',
    );
  });

  it('mostra no máximo 10, na ordem recebida, com o número de cada uma', () => {
    const closed = Array.from({ length: 15 }, (_, i) => ({
      closedId: i + 1,
      title: `Aba ${String(i + 1)}`,
      url: 'https://a.example/',
    }));
    const items = recentlyClosedItems(closed);
    expect(items).toHaveLength(RECENTLY_CLOSED_IN_MENU);
    expect(items[0]).toEqual({ closedId: 1, label: 'Aba 1' });
    expect(recentlyClosedItems([])).toEqual([]);
  });
});

describe('janelas fechadas na lista (FEAT-148)', () => {
  const tabs = [
    { url: 'https://a.example/', title: 'Gatos & cães' },
    { url: 'https://b.example/x', title: '' },
  ];

  it('diz quantas abas e o título da aba da frente', () => {
    expect(closedWindowLabel({ tabs, active: 0 })).toBe('Janela com 2 abas: Gatos && cães');
    expect(closedWindowLabel({ tabs, active: 1 })).toBe('Janela com 2 abas: b.example');
    expect(closedWindowLabel({ tabs: tabs.slice(0, 1), active: 0 })).toBe(
      'Janela com 1 aba: Gatos && cães',
    );
    expect(closedWindowLabel({ tabs, active: 9 })).toBe('Janela com 2 abas: Gatos && cães');
    expect(closedWindowLabel({ tabs: [], active: 0 })).toBe('Janela com 0 abas');
  });

  it('mantém a ordem e o número de cada janela', () => {
    const items = recentlyClosedWindowItems([
      { closedId: 7, window: { tabs, active: 0 } },
      { closedId: 3, window: { tabs: tabs.slice(1), active: 0 } },
    ]);
    expect(items).toEqual([
      { closedId: 7, label: 'Janela com 2 abas: Gatos && cães' },
      { closedId: 3, label: 'Janela com 1 aba: b.example' },
    ]);
  });
});
