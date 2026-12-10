import { describe, expect, it, vi } from 'vitest';
import type { SavedWindow } from '../domain/session/saved-session';
import { createNormalWindows } from './normal-windows';

const saved: SavedWindow = { tabs: [{ url: 'https://a.example/', title: 'A' }], active: 0 };
const windowOf = (scope: 'normal' | 'private', window: SavedWindow | null = saved) => ({
  scope,
  tabs: { sessionWindow: () => window },
});

describe('createNormalWindows (FEAT-148)', () => {
  it('guarda só a janela normal e a reabre como normal', () => {
    const openWindow = vi.fn();
    const closed = createNormalWindows(openWindow);
    closed.remember(windowOf('private'));
    closed.reopenFrom({ scope: 'normal' });
    expect(openWindow).not.toHaveBeenCalled();
    closed.remember(windowOf('normal'));
    closed.reopenFrom({ scope: 'normal' });
    expect(openWindow).toHaveBeenCalledExactlyOnceWith('normal', saved);
  });

  it('a janela privada não reabre nem lista as janelas normais', () => {
    const openWindow = vi.fn();
    const closed = createNormalWindows(openWindow);
    closed.remember(windowOf('normal'));
    closed.reopenFrom({ scope: 'private' });
    expect(openWindow).not.toHaveBeenCalled();
    expect(closed.menu({ scope: 'private' }).items).toEqual([]);
    const menu = closed.menu({ scope: 'normal' });
    expect(menu.items).toEqual([{ closedId: 1, label: 'Janela com 1 aba: A' }]);
    menu.reopen(1);
    expect(openWindow).toHaveBeenCalledExactlyOnceWith('normal', saved);
    expect(closed.menu({ scope: 'normal' }).items).toEqual([]);
  });

  it('apagar o histórico esquece as janelas', () => {
    const openWindow = vi.fn();
    const closed = createNormalWindows(openWindow);
    closed.remember(windowOf('normal'));
    closed.forget(null);
    closed.reopenFrom({ scope: 'normal' });
    expect(openWindow).not.toHaveBeenCalled();
  });
});
