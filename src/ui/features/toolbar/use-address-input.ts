import { useEffect, useState, type KeyboardEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { completedText, shouldComplete } from './inline-completion';
import { useAddressSuggestions } from './use-address-suggestions';

/** Endereço que a barra mostra para a aba: vazio na nova guia, nome internacional legível. */
function displayedAddress(activeTab: TabState | undefined): string {
  return activeTab?.isNewTab ? '' : (activeTab?.displayUrl ?? '');
}

/**
 * O texto da barra de endereço, as sugestões (FEAT-021) e o teclado delas. A barra volta a
 * mostrar o endereço real quando a aba ativa troca de página ou de aba.
 */
export function useAddressInput(
  activeTab: TabState | undefined,
  onSuggestionsOpenChange: (open: boolean) => void,
) {
  const shownAddress = displayedAddress(activeTab);
  const syncKey = `${activeTab?.id ?? 0}|${shownAddress}`;
  const [address, setAddress] = useState(shownAddress);
  const [syncedKey, setSyncedKey] = useState(syncKey);
  /** O usuário digitou algo desde que a barra mostrou o endereço: só então há sugestões. */
  const [editing, setEditing] = useState(false);
  /** A sugestão marcada pelas setas; -1 é o texto digitado. */
  const [highlighted, setHighlighted] = useState(-1);
  /** A última mudança foi uma letra digitada: a barra pode completar o domínio (FEAT-154). */
  const [completing, setCompleting] = useState(false);
  const suggestions = useAddressSuggestions(editing ? address : null);
  const listOpen = editing && suggestions.length > 0;
  const completion =
    editing && completing && highlighted === -1 ? completedText(address, suggestions) : null;

  // Ajustar o estado durante a renderização evita um efeito e mantém o foco do campo.
  if (syncedKey !== syncKey) {
    setSyncedKey(syncKey);
    setAddress(shownAddress);
    setEditing(false);
  }

  useEffect(() => {
    if (!listOpen) return;
    onSuggestionsOpenChange(true);
    return () => {
      onSuggestionsOpenChange(false);
    };
  }, [listOpen, onSuggestionsOpenChange]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    // Seta para a direita ou End aceitam o completado e deixam continuar digitando no fim.
    if (completion !== null && (event.key === 'ArrowRight' || event.key === 'End')) {
      setAddress(completion);
      setCompleting(false);
      return;
    }
    if (event.key === 'Escape' && listOpen) {
      event.preventDefault();
      setEditing(false);
      return;
    }
    if (!listOpen || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    event.preventDefault();
    setCompleting(false);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    // -1 é o texto digitado: dá para voltar a ele depois de passar pelas sugestões.
    setHighlighted((current) => {
      const next = current + step;
      if (next < -1) return suggestions.length - 1;
      return next >= suggestions.length ? -1 : next;
    });
  }

  return {
    address,
    /** O que o campo mostra: o digitado ou, completando, o domínio inteiro (FEAT-154). */
    value: completion ?? address,
    /** O domínio completado, com o pedaço depois do digitado a selecionar; `null` sem ele. */
    completion,
    suggestions,
    listOpen,
    highlighted,
    onKeyDown,
    /** `inputType` é o do evento de entrada: só uma letra digitada completa. */
    type: (text: string, inputType?: string) => {
      setAddress(text);
      setEditing(true);
      setHighlighted(-1);
      setCompleting(shouldComplete(inputType));
    },
    clear: () => {
      setAddress('');
      setCompleting(false);
    },
    stopEditing: () => {
      setEditing(false);
    },
    /** A sugestão que o Enter abre agora, se houver uma marcada. */
    highlightedSuggestion: () => (listOpen ? suggestions[highlighted] : undefined),
    /**
     * Termina a edição e devolve o endereço a abrir: o escolhido, que a barra passa a mostrar
     * mesmo se for a página já aberta, o domínio completado ou o texto digitado.
     */
    commit: (chosen?: string): string => {
      const target = chosen ?? completion ?? address;
      setAddress(target);
      setEditing(false);
      setHighlighted(-1);
      setCompleting(false);
      return target;
    },
  };
}
