import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';
import {
  historyMenuItems,
  type HistoryDirection,
  type PageHistoryList,
} from '../../domain/page-menu/history-menu';

/** O que o menu faz com a escolha: pular páginas na aba ativa ou abrir a página de histórico. */
export type HistoryMenuActions = { goBy: (offset: number) => void; openHistory: () => void };

/**
 * Os itens nativos da lista do Voltar ou do Avançar (FEAT-158), já ligados às ações; vazio se
 * não há para onde ir. No fim, "Mostrar todo o histórico" leva à página de histórico.
 */
export function historyMenuTemplate(
  list: PageHistoryList,
  direction: HistoryDirection,
  actions: HistoryMenuActions,
): MenuItemConstructorOptions[] {
  const pages = historyMenuItems(list, direction).map(({ offset, label }) => ({
    label,
    click: () => {
      actions.goBy(offset);
    },
  }));
  if (pages.length === 0) return [];
  return [
    ...pages,
    { type: 'separator' as const },
    { label: 'Mostrar todo o histórico (Ctrl+H)', click: actions.openHistory },
  ];
}

/**
 * Mostra a lista do botão no ponto do clique (FEAT-158). Como os outros menus, é montada a cada
 * pedido e descartada ao fechar: nada fica na memória entre um clique e outro.
 */
export function showHistoryMenu(
  window: BrowserWindow,
  list: PageHistoryList | null,
  direction: HistoryDirection,
  actions: HistoryMenuActions,
): void {
  if (window.isDestroyed() || !list) return;
  const template = historyMenuTemplate(list, direction, actions);
  if (template.length > 0) Menu.buildFromTemplate(template).popup({ window });
}
