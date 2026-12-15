/**
 * Menu do botão direito da página (FEAT-085, RF-NAV-17). Esta regra só decide os itens a partir
 * do que o Chromium conta sobre o clique; o adaptador do Electron desenha o menu nativo e
 * executa o item escolhido.
 */
import { selectionAddress } from './selection-address';

/** O que o Chromium conta sobre o lugar clicado (subconjunto de `ContextMenuParams`). */
export type PageMenuTarget = {
  linkURL: string;
  srcURL: string;
  mediaType: string;
  selectionText: string;
  isEditable: boolean;
  /** A palavra errada sob o clique e as sugestões do corretor do sistema (FEAT-099). */
  misspelledWord?: string;
  dictionarySuggestions?: readonly string[];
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
  /**
   * Oferece "Abrir link na janela Tor" (FEAT-138): nas janelas normal e privada. Na janela Tor, a
   * aba nova já sai pelo Tor.
   */
  offersTorWindow: boolean;
  /** Nome do buscador escolhido, para "Pesquisar no …". */
  searchEngineName: string;
  /**
   * Oferece "Esconder este elemento" (FEAT-094): só na janela normal e numa página da web, porque
   * a regra fica gravada com o site.
   */
  canHideElements: boolean;
  /** Oferece capturar a página (FEAT-110): numa página da web fora do modo cofre. */
  canCapture: boolean;
};

export type PageMenuCommand =
  | 'open-link-in-background'
  | 'open-link-in-private-window'
  | 'open-link-in-tor-window'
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
  | 'open-selection-address'
  | 'search-selection'
  | 'go-back'
  | 'go-forward'
  | 'reload'
  | 'save-page'
  | 'print-page'
  | 'capture-visible'
  | 'capture-full'
  | 'hide-element'
  | 'replace-misspelling'
  | 'add-to-dictionary';

export type PageMenuItem = {
  command: PageMenuCommand;
  label: string;
  enabled: boolean;
  /**
   * A palavra que o item escreve, em "trocar pela sugestão" (FEAT-099), ou o endereço que abre, em
   * "abrir o endereço selecionado" (FEAT-164).
   */
  value?: string;
};
/** `null` é um separador entre grupos. */
export type PageMenuEntry = PageMenuItem | null;

/** Até quantas sugestões do corretor aparecem no menu, como nos outros navegadores. */
const MAX_SPELLING_SUGGESTIONS = 5;

/** Até quantos caracteres da seleção aparecem em "Pesquisar …". */
const SELECTION_PREVIEW_LENGTH = 24;

function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function item(command: PageMenuCommand, label: string, enabled = true): PageMenuItem {
  return { command, label, enabled };
}

/** Os itens de um link; o menu dos favoritos e do histórico usa só estes (FEAT-141). */
export type LinkMenuCommand = Extract<
  PageMenuCommand,
  | 'open-link-in-background'
  | 'open-link-in-private-window'
  | 'open-link-in-tor-window'
  | 'copy-link'
>;
export type LinkMenuItem = PageMenuItem & { command: LinkMenuCommand };
export type LinkMenuContext = Pick<PageMenuContext, 'offersPrivateWindow' | 'offersTorWindow'>;

function linkItem(command: LinkMenuCommand, label: string): LinkMenuItem {
  return { command, label, enabled: true };
}

/**
 * Os itens do menu de um link: abrir em nova aba, na janela privada (só a normal oferece), na
 * janela Tor (as normal e privada) e copiar. Fora de http(s), só copiar: o resto abriria um
 * esquema que a aba não aceita.
 */
export function linkMenuItems(url: string, context: LinkMenuContext): LinkMenuItem[] {
  if (url === '') return [];
  if (!isWebUrl(url)) return [linkItem('copy-link', 'Copiar endereço do link')];
  return [
    linkItem('open-link-in-background', 'Abrir link em nova aba'),
    ...(context.offersPrivateWindow
      ? [linkItem('open-link-in-private-window', 'Abrir link em janela privada')]
      : []),
    ...(context.offersTorWindow
      ? [linkItem('open-link-in-tor-window', 'Abrir link na janela Tor')]
      : []),
    linkItem('copy-link', 'Copiar endereço do link'),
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

/** As sugestões para a palavra errada sob o clique, e guardá-la no dicionário (FEAT-099). */
function spellingItems(target: PageMenuTarget): PageMenuItem[] {
  const word = target.misspelledWord ?? '';
  if (!target.isEditable || word === '') return [];
  const suggestions = (target.dictionarySuggestions ?? []).slice(0, MAX_SPELLING_SUGGESTIONS);
  return [
    ...(suggestions.length > 0
      ? suggestions.map((suggestion) => ({
          ...item('replace-misspelling', suggestion),
          value: suggestion,
        }))
      : [item('replace-misspelling', 'Sem sugestões', false)]),
    item('add-to-dictionary', `Adicionar "${selectionPreview(word)}" ao dicionário`),
  ];
}

/** O que o campo clicado permite, como o Chromium conta (`ContextMenuParams.editFlags`). */
export type EditFlags = PageMenuTarget['editFlags'];

/**
 * Desfazer, refazer, recortar, copiar, colar e selecionar tudo, cada um ativo só quando o campo
 * permite. Também é o menu dos campos da interface do Glove (FEAT-144).
 */
export function editMenuItems(flags: EditFlags): PageMenuItem[] {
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

/**
 * Endereço escrito como texto na seleção, fora de um link: abre em nova aba (FEAT-164). Dentro de
 * um link, "Abrir link em nova aba" já cobre.
 */
function selectionAddressItems(target: PageMenuTarget): PageMenuItem[] {
  if (target.linkURL !== '') return [];
  const url = selectionAddress(target.selectionText);
  if (url === null) return [];
  const label = `Abrir "${selectionPreview(target.selectionText)}" em nova aba`;
  return [{ ...item('open-selection-address', label), value: url }];
}

function selectionItems(target: PageMenuTarget, context: PageMenuContext): PageMenuItem[] {
  const preview = selectionPreview(target.selectionText);
  if (preview === '') return [];
  const search = item('search-selection', `Pesquisar "${preview}" no ${context.searchEngineName}`);
  const open = selectionAddressItems(target);
  // No campo editável, "Copiar" já está entre os itens de edição.
  return target.isEditable ? [...open, search] : [...open, item('copy', 'Copiar'), search];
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
    spellingItems(target),
    linkMenuItems(target.linkURL, context),
    imageItems(target),
    target.isEditable ? editMenuItems(target.editFlags) : [],
    selectionItems(target, context),
  ].filter((group) => group.length > 0);
  if (groups.length === 0) {
    // Salvar e imprimir (FEAT-091), como nos outros navegadores.
    groups.push(pageItems(context), [
      item('save-page', 'Salvar página como…'),
      item('print-page', 'Imprimir…'),
      ...(context.canCapture
        ? [
            item('capture-visible', 'Capturar área visível'),
            item('capture-full', 'Capturar página inteira'),
          ]
        : []),
    ]);
  }
  if (context.canHideElements && !target.isEditable) {
    groups.push([item('hide-element', 'Esconder este elemento…')]);
  }
  return groups.flatMap((group, index) => (index === 0 ? group : [null, ...group]));
}
