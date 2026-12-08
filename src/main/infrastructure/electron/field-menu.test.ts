import { describe, expect, it, vi } from 'vitest';
import { addressMenuTemplate, fieldMenuTemplate, type FieldPage } from './field-menu';

vi.mock('electron', () => ({ clipboard: { readText: vi.fn() }, Menu: {} }));

function fakePage() {
  return {
    undo: vi.fn(),
    redo: vi.fn(),
    cut: vi.fn(),
    copy: vi.fn(),
    paste: vi.fn(),
    selectAll: vi.fn(),
  } satisfies FieldPage;
}

const ALL = {
  canUndo: true,
  canRedo: true,
  canCut: true,
  canCopy: true,
  canPaste: true,
  canSelectAll: true,
};

function click(items: Electron.MenuItemConstructorOptions[], label: string): void {
  const entry = items.find((item) => item.label === label);
  if (!entry?.click) throw new Error(`Sem o item ${label}.`);
  (entry.click as () => void)();
}

describe('fieldMenuTemplate (FEAT-144)', () => {
  it('cada item de edição age no campo da interface (CA-06)', () => {
    const page = fakePage();
    const items = fieldMenuTemplate(ALL, page);
    expect(items.map((item) => item.label)).toEqual([
      'Desfazer',
      'Refazer',
      'Recortar',
      'Copiar',
      'Colar',
      'Selecionar tudo',
    ]);
    for (const label of ['Desfazer', 'Refazer', 'Recortar', 'Copiar', 'Colar', 'Selecionar tudo']) {
      click(items, label);
    }
    for (const action of Object.values(page)) expect(action).toHaveBeenCalledOnce();
  });

  it('o que o campo não permite fica desligado', () => {
    const items = fieldMenuTemplate({ ...ALL, canPaste: false, canUndo: false }, fakePage());
    expect(items.filter((item) => item.enabled === false).map((item) => item.label)).toEqual([
      'Desfazer',
      'Colar',
    ]);
  });
});

describe('addressMenuTemplate (FEAT-144)', () => {
  const field = { hasSelection: true, hasText: true };

  it('"Colar e ir" leva o texto lido ao abrir o menu, já numa linha só (CA-02, CA-05)', () => {
    const go = vi.fn<(text: string) => void>();
    const items = addressMenuTemplate(field, 'https://exemplo.com/a/\nb', {
      page: fakePage(),
      go,
    });
    click(items, 'Colar e ir para https://exemplo.com/a/b');
    expect(go).toHaveBeenCalledWith('https://exemplo.com/a/b');
  });

  it('recortar, copiar, colar e selecionar tudo agem na barra, sem navegar', () => {
    const page = fakePage();
    const go = vi.fn();
    const items = addressMenuTemplate(field, 'gatos', { page, go });
    for (const label of ['Recortar', 'Copiar', 'Colar', 'Selecionar tudo']) click(items, label);
    expect(page.cut).toHaveBeenCalledOnce();
    expect(page.copy).toHaveBeenCalledOnce();
    expect(page.paste).toHaveBeenCalledOnce();
    expect(page.selectAll).toHaveBeenCalledOnce();
    expect(go).not.toHaveBeenCalled();
  });

  it('tem um separador antes de selecionar tudo', () => {
    const items = addressMenuTemplate(field, '', { page: fakePage(), go: vi.fn() });
    expect(items[4]).toEqual({ type: 'separator' });
  });
});
