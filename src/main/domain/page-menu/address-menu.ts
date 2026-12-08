/**
 * Menu do botão direito da barra de endereço (FEAT-144, RF-NAV-27). Esta regra decide os itens e
 * o texto que "Colar e ir" leva; o adaptador do Electron lê a área de transferência, desenha o
 * menu nativo e executa o item escolhido.
 */
import { MAX_ADDRESS_LENGTH } from '../../../contracts/limits';
import { looksLikeAddress } from '../navigation';
import { selectionPreview } from './page-menu';

export type AddressMenuCommand = 'cut' | 'copy' | 'paste' | 'paste-and-go' | 'select-all';

export type AddressMenuItem = { command: AddressMenuCommand; label: string; enabled: boolean };
/** `null` é um separador entre grupos. */
export type AddressMenuEntry = AddressMenuItem | null;

/** O que a barra conta sobre o campo no momento do clique. */
export type AddressFieldState = { hasSelection: boolean; hasText: boolean };

const LINE_BREAKS = /\s*[\r\n]+\s*/g;

/**
 * O texto da área de transferência pronto para a barra, ou `''` se não há o que colar. Um
 * endereço quebrado em linhas (copiado de um e-mail ou de um PDF) volta a ser um só; outro texto
 * vira uma linha, com os espaços juntos. Texto maior do que a barra aceita não vai.
 */
export function pastedAddress(clipboardText: string): string {
  const joined = clipboardText.replace(LINE_BREAKS, '').trim();
  const text = looksLikeAddress(joined) ? joined : clipboardText.replace(/\s+/g, ' ').trim();
  return text.length > MAX_ADDRESS_LENGTH ? '' : text;
}

function item(command: AddressMenuCommand, label: string, enabled: boolean): AddressMenuItem {
  return { command, label, enabled };
}

/** "Colar e ir para exemplo.com" para um endereço; "Colar e pesquisar "…"" para outro texto. */
function pasteAndGoLabel(pasted: string): string {
  if (pasted === '') return 'Colar e ir';
  const preview = selectionPreview(pasted);
  return looksLikeAddress(pasted) ? `Colar e ir para ${preview}` : `Colar e pesquisar "${preview}"`;
}

/**
 * Os itens do menu da barra: recortar e copiar com texto selecionado, colar e "colar e ir" com
 * algo na área de transferência (`pasted`, já passado por `pastedAddress`) e selecionar tudo com
 * a barra preenchida.
 */
export function addressMenuEntries(field: AddressFieldState, pasted: string): AddressMenuEntry[] {
  const canPaste = pasted !== '';
  return [
    item('cut', 'Recortar', field.hasSelection),
    item('copy', 'Copiar', field.hasSelection),
    item('paste', 'Colar', canPaste),
    item('paste-and-go', pasteAndGoLabel(pasted), canPaste),
    null,
    item('select-all', 'Selecionar tudo', field.hasText),
  ];
}
