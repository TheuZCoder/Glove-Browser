import { describe, expect, it, vi } from 'vitest';
import type { FolderMenuEntry } from '../../domain/bookmarks/bookmarks-bar';
import { bookmarksMenuTemplate } from './bookmarks-menu';

vi.mock('electron', () => ({ Menu: {} }));

const ENTRIES: FolderMenuEntry[] = [
  { kind: 'bookmark', label: 'Correio', url: 'https://mail.test/' },
  {
    kind: 'folder',
    label: 'Trabalho',
    children: [{ kind: 'bookmark', label: 'Planilha', url: 'https://sheet.test/' }],
  },
  { kind: 'folder', label: 'Vazia', children: [] },
];

function actions() {
  return { open: vi.fn(), openInBackground: vi.fn() };
}

type Item = Electron.MenuItemConstructorOptions;

function clickOn(item: Item | undefined, keys: { ctrlKey?: boolean } = {}): void {
  if (!item?.click) throw new Error('Item sem clique.');
  (item.click as (item: unknown, window: unknown, keys: unknown) => void)(null, null, keys);
}

describe('bookmarksMenuTemplate (FEAT-162)', () => {
  it('CA-05: favoritos, subpastas como submenus e pasta vazia', () => {
    const items = bookmarksMenuTemplate(ENTRIES, actions());
    expect(items.map((item) => item.label)).toEqual(['Correio', 'Trabalho', 'Vazia']);
    const work = items[1]?.submenu as Item[];
    expect(work.map((item) => item.label)).toEqual(['Planilha']);
    expect(items[2]?.submenu).toEqual([{ label: '(vazia)', enabled: false }]);
  });

  it('CA-05: escolher um favorito abre na aba ativa; com Ctrl, numa aba nova', () => {
    const done = actions();
    const items = bookmarksMenuTemplate(ENTRIES, done);
    clickOn(items[0]);
    expect(done.open).toHaveBeenCalledWith('https://mail.test/');
    clickOn((items[1]?.submenu as Item[])[0], { ctrlKey: true });
    expect(done.openInBackground).toHaveBeenCalledWith('https://sheet.test/');
    expect(done.open).toHaveBeenCalledOnce();
  });

  it('a raiz sem nada mostra que está vazia', () => {
    expect(bookmarksMenuTemplate([], actions())).toEqual([{ label: '(vazia)', enabled: false }]);
  });
});
