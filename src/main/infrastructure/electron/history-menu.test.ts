import { describe, expect, it, vi } from 'vitest';
import { historyMenuTemplate } from './history-menu';

vi.mock('electron', () => ({ Menu: {} }));

const LIST = {
  pages: [
    { url: 'https://a.test/', title: 'A' },
    { url: 'https://b.test/', title: 'B' },
    { url: 'https://c.test/', title: 'C' },
  ],
  index: 2,
};

function actions() {
  return { goBy: vi.fn(), openHistory: vi.fn() };
}

function click(items: Electron.MenuItemConstructorOptions[], label: string): void {
  const entry = items.find((item) => item.label === label);
  if (!entry?.click) throw new Error(`Sem o item ${label}.`);
  (entry.click as () => void)();
}

describe('historyMenuTemplate (FEAT-158)', () => {
  it('CA-03: escolher uma página pula direto para ela', () => {
    const done = actions();
    const items = historyMenuTemplate(LIST, 'back', done);
    expect(items.map((item) => item.label ?? item.type)).toEqual([
      'B',
      'A',
      'separator',
      'Mostrar todo o histórico (Ctrl+H)',
    ]);
    click(items, 'A');
    expect(done.goBy).toHaveBeenCalledWith(-2);
  });

  it('CA-06: "Mostrar todo o histórico" abre a página de histórico', () => {
    const done = actions();
    click(historyMenuTemplate(LIST, 'back', done), 'Mostrar todo o histórico (Ctrl+H)');
    expect(done.openHistory).toHaveBeenCalledOnce();
    expect(done.goBy).not.toHaveBeenCalled();
  });

  it('sem página para a frente, não há menu', () => {
    expect(historyMenuTemplate(LIST, 'forward', actions())).toEqual([]);
  });
});
