import { describe, expect, it } from 'vitest';
import { GloveFailure } from '../domain/glove-failure';
import type { PopupContents } from './ports';
import { setup } from './tab-manager.fixtures';

describe('TabManager: abas em segundo plano (FEAT-085)', () => {
  const popup: PopupContents = { kind: 'popup-contents', state: 'conteúdo' };

  it('o link aberto pelo menu entra logo depois da aba ativa, sem trocar de aba', () => {
    const { manager } = setup();
    manager.open('a.example');
    manager.open('b.example');
    const [first] = manager.snapshot();
    if (!first) throw new Error('sem aba');
    manager.activate(first.id);

    manager.openInBackground('https://c.example/');

    const tabs = manager.snapshot();
    expect(tabs.map(({ url }) => url)).toEqual([
      'https://a.example/',
      'https://c.example/',
      'https://b.example/',
    ]);
    expect(manager.activeId).toBe(first.id);
    expect(tabs[1]).toMatchObject({ isNewTab: false, isLoading: true });
  });

  it('respeita o limite de abas', () => {
    const { manager } = setup({ maxTabs: 1 });
    manager.open('a.example');
    expect(() => {
      manager.openInBackground('https://b.example/');
    }).toThrow(GloveFailure);
    expect(manager.snapshot()).toHaveLength(1);
  });

  it('Ctrl+clique ou clique do meio abre o pop-up sem tirar o usuário da página', () => {
    const { manager, surface } = setup();
    manager.open('a.example');
    const activeBefore = manager.activeId;
    const accept = surface.view(0).events.onPopupRequested('https://b.example/', true);
    accept?.(popup);
    expect(manager.snapshot()).toHaveLength(2);
    expect(manager.activeId).toBe(activeBefore);
    expect(surface.visible.has(surface.view(1))).toBe(false);
  });
});
