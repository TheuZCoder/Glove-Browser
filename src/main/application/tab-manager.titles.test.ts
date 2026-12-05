import { describe, expect, it, vi } from 'vitest';
import { TITLE_BURST_MS, titleUrgencyOf } from './tab-events';
import { setup } from './tab-manager.fixtures';

describe('titleUrgencyOf (FEAT-133)', () => {
  it('a primeira troca é urgente; as seguintes da rajada esperam', () => {
    let now = 5_000;
    const urgency = titleUrgencyOf(() => now);
    expect(urgency()).toBe('interaction');
    now += 100;
    expect(urgency()).toBe('background');
    now += TITLE_BURST_MS - 1;
    expect(urgency()).toBe('background');
  });

  it('depois de um segundo parado, a troca volta a ser urgente', () => {
    let now = 0;
    const urgency = titleUrgencyOf(() => now);
    urgency();
    now += TITLE_BURST_MS;
    expect(urgency()).toBe('interaction');
  });
});

describe('TabManager: título que muda sem parar (FEAT-133)', () => {
  function titledTab() {
    let now = 10_000;
    const history = { recordVisit: vi.fn(), updateTitle: vi.fn() };
    const context = setup({ now: () => now, history });
    context.manager.open('example.com');
    const view = context.surface.view(0);
    view.url = 'https://example.com/';
    view.events.onNavigated();
    context.onChange.mockClear();
    const advance = (ms: number) => {
      now += ms;
    };
    return { ...context, events: view.events, history, advance };
  }

  it('avisa a UI já na primeira troca e junta as seguintes da rajada', () => {
    const { manager, events, onChange, advance } = titledTab();
    events.onTitleChanged('Placar 1');
    advance(100);
    events.onTitleChanged('Placar 2');
    expect(onChange.mock.calls).toEqual([['interaction'], ['background']]);
    expect(manager.snapshot()[0]).toMatchObject({ title: 'Placar 2' });
  });

  it('o histórico guarda cada título, inclusive o último da rajada', () => {
    const { events, history, advance } = titledTab();
    events.onTitleChanged('Placar 1');
    advance(100);
    events.onTitleChanged('Placar 2');
    expect(history.updateTitle).toHaveBeenLastCalledWith('https://example.com/', 'Placar 2');
  });
});
