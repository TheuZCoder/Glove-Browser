import { describe, expect, it } from 'vitest';
import { splitIdleTabs } from './idle-tabs';
import type { SavedTab } from './saved-session';

const TODAY = 20_000;
const page = (name: string, extra: Partial<SavedTab> = {}): SavedTab => ({
  url: `https://${name}.example/`,
  title: name,
  ...extra,
});

describe('splitIdleTabs (FEAT-135)', () => {
  it('CA-01: a aba parada há o prazo ou mais vai para a lista; a de ontem fica', () => {
    const tabs = [
      page('a', { usedOn: TODAY }),
      page('b', { usedOn: TODAY - 7 }),
      page('c', { usedOn: TODAY - 6 }),
      page('d', { usedOn: TODAY - 40 }),
    ];
    const { window, idle } = splitIdleTabs({ tabs, active: 0 }, TODAY, 7);
    expect(idle.map((tab) => tab.title)).toEqual(['b', 'd']);
    expect(window).toEqual({ tabs: [tabs[0], tabs[2]], active: 0 });
  });

  it('CA-02: a da frente, a fixada e a sem data voltam mesmo paradas', () => {
    const tabs = [
      page('fixada', { pinned: true, usedOn: 0 }),
      page('antiga'),
      page('parada', { usedOn: 0 }),
      page('frente', { usedOn: 0 }),
    ];
    const { window, idle } = splitIdleTabs({ tabs, active: 3 }, TODAY, 7);
    expect(idle.map((tab) => tab.title)).toEqual(['parada']);
    expect(window.tabs.map((tab) => tab.title)).toEqual(['fixada', 'antiga', 'frente']);
    expect(window.active).toBe(2);
  });

  it('nada parado: a janela volta igual', () => {
    const saved = { tabs: [page('a', { usedOn: TODAY }), page('b', { usedOn: TODAY })], active: 1 };
    expect(splitIdleTabs(saved, TODAY, 30)).toEqual({ window: saved, idle: [] });
  });

  it('data no futuro (relógio mudou) não guarda a aba', () => {
    const saved = { tabs: [page('a'), page('b', { usedOn: TODAY + 100 })], active: 0 };
    expect(splitIdleTabs(saved, TODAY, 7).idle).toEqual([]);
  });
});
