import {
  clipboard,
  Menu,
  type BrowserWindow,
  type MenuItemConstructorOptions,
  type WebContents,
} from 'electron';
import {
  addressMenuEntries,
  pastedAddress,
  type AddressFieldState,
  type AddressMenuCommand,
} from '../../domain/page-menu/address-menu';
import { editMenuItems, type PageMenuCommand } from '../../domain/page-menu/page-menu';

/** A parte da interface que os menus dos campos usam; um teste troca por uma falsa. */
export type FieldPage = Pick<WebContents, 'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'selectAll'>;

type EditCommand = Extract<
  PageMenuCommand,
  'undo' | 'redo' | 'cut' | 'copy' | 'paste' | 'select-all'
>;

const EDIT: Record<EditCommand, (page: FieldPage) => void> = {
  undo: (page) => {
    page.undo();
  },
  redo: (page) => {
    page.redo();
  },
  cut: (page) => {
    page.cut();
  },
  copy: (page) => {
    page.copy();
  },
  paste: (page) => {
    page.paste();
  },
  'select-all': (page) => {
    page.selectAll();
  },
};

function isEditCommand(command: PageMenuCommand): command is EditCommand {
  return command in EDIT;
}

/** Os itens nativos do menu de um campo de texto da interface (FEAT-144). */
export function fieldMenuTemplate(
  flags: Parameters<typeof editMenuItems>[0],
  page: FieldPage,
): MenuItemConstructorOptions[] {
  return editMenuItems(flags).map((entry) => ({
    label: entry.label,
    enabled: entry.enabled,
    click: () => {
      if (isEditCommand(entry.command)) EDIT[entry.command](page);
    },
  }));
}

/**
 * O Electron não tem menu do botão direito: sem isto, os campos da interface (busca na página,
 * busca nas abas, nova guia) não colavam pelo mouse (FEAT-144). A barra de endereço tem o seu,
 * com "Colar e ir", e por isso cancela o evento na própria UI.
 */
export function watchFieldMenu(window: BrowserWindow): void {
  const contents = window.webContents;
  contents.on('context-menu', (_event, params) => {
    if (!params.isEditable || window.isDestroyed()) return;
    Menu.buildFromTemplate(fieldMenuTemplate(params.editFlags, contents)).popup({ window });
  });
}

/** "Colar e ir" e a página da UI; o resto o menu faz direto no campo. */
export type AddressMenuDeps = { page: FieldPage; go: (text: string) => void };

const ADDRESS: Record<AddressMenuCommand, (deps: AddressMenuDeps, pasted: string) => void> = {
  cut: ({ page }) => {
    page.cut();
  },
  copy: ({ page }) => {
    page.copy();
  },
  paste: ({ page }) => {
    page.paste();
  },
  'paste-and-go': ({ go }, pasted) => {
    go(pasted);
  },
  'select-all': ({ page }) => {
    page.selectAll();
  },
};

/** Os itens nativos do menu da barra de endereço, já ligados às ações (FEAT-144). */
export function addressMenuTemplate(
  field: AddressFieldState,
  clipboardText: string,
  deps: AddressMenuDeps,
): MenuItemConstructorOptions[] {
  // O texto é lido uma vez, ao abrir o menu: o que o rótulo mostra é o que "Colar e ir" leva.
  const pasted = pastedAddress(clipboardText);
  return addressMenuEntries(field, pasted).map((entry) =>
    entry === null
      ? { type: 'separator' as const }
      : {
          label: entry.label,
          enabled: entry.enabled,
          click: () => {
            ADDRESS[entry.command](deps, pasted);
          },
        },
  );
}

/**
 * Mostra o menu nativo da barra de endereço (FEAT-144). A área de transferência só é lida aqui,
 * no clique direito do usuário, e nada dela sai do computador além do "Colar e ir" escolhido.
 */
export async function showAddressMenu(
  window: BrowserWindow,
  field: AddressFieldState,
  go: (text: string) => void,
): Promise<void> {
  if (window.isDestroyed()) return;
  const clipboardText = await clipboard.readText();
  if (window.isDestroyed()) return;
  const template = addressMenuTemplate(field, clipboardText, { page: window.webContents, go });
  Menu.buildFromTemplate(template).popup({ window });
}
