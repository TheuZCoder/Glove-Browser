/**
 * Menu do botão direito da página (FEAT-085, RF-NAV-17). Esta regra só decide os itens a partir
 * do que o Chromium conta sobre o clique; o adaptador do Electron desenha o menu nativo e
 * executa o item escolhido.
 */

/** O que o Chromium conta sobre o lugar clicado (subconjunto de `ContextMenuParams`). */
export type PageMenuTarget = {
  linkURL: string;
  srcURL: string;
  mediaType: string;
  selectionText: string;
  isEditable: boolean;
  editFlags: {
    canUndo: boolean;
    canRedo: boolean;
    canCut: boolean;
    canCopy: boolean;
    canPaste: boolean;
    canSelectAll: boolean;
  };
};

/** O que a janela permite agora. */
export type PageMenuContext = {
  canGoBack: boolean;
  canGoForward: boolean;
  /** Só a janela normal oferece "abrir em janela privada": a da janela Tor sairia do Tor. */
  offersPrivateWindow: boolean;
  /** Nome do buscador escolhido, para "Pesquisar no …". */
  searchEngineName: string;
  /**
   * Oferece "Esconder este elemento" (FEAT-094): só na janela normal e numa página da web, porque
   * a regra fica gravada com o site.
   */
  canHideElements: boolean;
};

export type PageMenuCommand =
  | 'open-link-in-background'
  | 'open-link-in-private-window'
  | 'copy-link'
  | 'open-image-in-background'
  | 'save-image'
  | 'copy-image'
  | 'copy-image-address'
  | 'undo'
  | 'redo'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'select-all'
  | 'search-selection'
  | 'go-back'
  | 'go-forward'
  | 'reload'
  | 'save-page'
  | 'print-page'
  | 'hide-element';

export type PageMenuItem = { command: PageMenuCommand; label: string; enabled: boolean };
/** `null` é um separador entre grupos. */
export type PageMenuEntry = PageMenuItem | null;

/** Até quantos caracteres da seleção aparecem em "Pesquisar …". */
const SELECTION_PREVIEW_LENGTH = 24;

function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function item(command: PageMenuCommand, label: string, enabled = true): PageMenuItem {
  return { command, label, enabled };
}

function linkItems(target: PageMenuTarget, context: PageMenuContext): PageMenuItem[] {
  if (target.linkURL === '') return [];
  if (!isWebUrl(target.linkURL)) return [item('copy-link', 'Copiar endereço do link')];
  return [
    item('open-link-in-background', 'Abrir link em nova aba'),
    ...(context.offersPrivateWindow
      ? [item('open-link-in-private-window', 'Abrir link em janela privada')]
      : []),
    item('copy-link', 'Copiar endereço do link'),
  ];
}

function imageItems(target: PageMenuTarget): PageMenuItem[] {
  if (target.mediaType !== 'image' || target.srcURL === '') return [];
  const web = isWebUrl(target.srcURL);
  return [
    ...(web ? [item('open-image-in-background', 'Abrir imagem em nova aba')] : []),
    item('save-image', 'Salvar imagem como…'),
    item('copy-image', 'Copiar imagem'),
    ...(web ? [item('copy-image-address', 'Copiar endereço da imagem')] : []),
  ];
}

function editItems(target: PageMenuTarget): PageMenuItem[] {
  if (!target.isEditable) return [];
  const flags = target.editFlags;
  return [
    item('undo', 'Desfazer', flags.canUndo),
    item('redo', 'Refazer', flags.canRedo),
    item('cut', 'Recortar', flags.canCut),
    item('copy', 'Copiar', flags.canCopy),
    item('paste', 'Colar', flags.canPaste),
    item('select-all', 'Selecionar tudo', flags.canSelectAll),
  ];
}

/** O texto selecionado numa linha só, curto o bastante para caber no menu. */
export function selectionPreview(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > SELECTION_PREVIEW_LENGTH
    ? `${line.slice(0, SELECTION_PREVIEW_LENGTH)}…`
    : line;
}

function selectionItems(target: PageMenuTarget, context: PageMenuContext): PageMenuItem[] {
  const preview = selectionPreview(target.selectionText);
  if (preview === '') return [];
  const search = item('search-selection', `Pesquisar "${preview}" no ${context.searchEngineName}`);
  // No campo editável, "Copiar" já está entre os itens de edição.
  return target.isEditable ? [search] : [item('copy', 'Copiar'), search];
}

function pageItems(context: PageMenuContext): PageMenuItem[] {
  return [
    item('go-back', 'Voltar', context.canGoBack),
    item('go-forward', 'Avançar', context.canGoForward),
    item('reload', 'Recarregar'),
  ];
}

/**
 * Os itens do menu, em grupos separados por `null`. Clique em link, imagem, seleção ou campo
 * mostra só o que serve para eles; num lugar vazio da página, voltar, avançar e recarregar.
 */
export function pageMenuEntries(target: PageMenuTarget, context: PageMenuContext): PageMenuEntry[] {
  const groups = [
    linkItems(target, context),
    imageItems(target),
    editItems(target),
    selectionItems(target, context),
  ].filter((group) => group.length > 0);
  if (groups.length === 0) {
    // Salvar e imprimir (FEAT-091), como nos outros navegadores.
    groups.push(pageItems(context), [
      item('save-page', 'Salvar página como…'),
      item('print-page', 'Imprimir…'),
    ]);
  }
  if (context.canHideElements && !target.isEditable) {
    groups.push([item('hide-element', 'Esconder este elemento…')]);
  }
  return groups.flatMap((group, index) => (index === 0 ? group : [null, ...group]));
}
