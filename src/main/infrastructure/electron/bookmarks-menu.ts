import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';
import type { FolderMenuEntry } from '../../domain/bookmarks/bookmarks-bar';

/** O que o menu faz com o favorito escolhido: abrir na aba ativa ou, com Ctrl, numa aba nova. */
export type BookmarksMenuActions = {
  open: (url: string) => void;
  openInBackground: (url: string) => void;
};

/** Só as teclas que o clique no item traz (subconjunto do `KeyboardEvent` do Electron). */
type ClickKeys = { ctrlKey?: boolean; metaKey?: boolean };

/**
 * Os itens nativos do menu de uma pasta da barra de favoritos (FEAT-162): favoritos abrem,
 * subpastas viram submenus e a pasta vazia diz que está vazia.
 */
export function bookmarksMenuTemplate(
  entries: readonly FolderMenuEntry[],
  actions: BookmarksMenuActions,
): MenuItemConstructorOptions[] {
  if (entries.length === 0) return [{ label: '(vazia)', enabled: false }];
  return entries.map((entry) =>
    entry.kind === 'folder'
      ? { label: entry.label, submenu: bookmarksMenuTemplate(entry.children, actions) }
      : {
          label: entry.label,
          click: (_item: unknown, _window: unknown, keys: ClickKeys) => {
            if (keys.ctrlKey || keys.metaKey) actions.openInBackground(entry.url);
            else actions.open(entry.url);
          },
        },
  );
}

/**
 * Mostra o menu da pasta logo abaixo do botão, no ponto (`x`, `y`) da janela. Como os outros
 * menus, é montado a cada clique e descartado ao fechar: nada fica na memória.
 */
export function showBookmarksMenu(
  window: BrowserWindow,
  entries: readonly FolderMenuEntry[],
  at: { x: number; y: number },
  actions: BookmarksMenuActions,
): void {
  if (window.isDestroyed()) return;
  Menu.buildFromTemplate(bookmarksMenuTemplate(entries, actions)).popup({ window, ...at });
}
