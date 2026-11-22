import { Globe2, History, LockKeyhole, Search, Star, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { useAddressSuggestions } from './use-address-suggestions';

type AddressBarProps = {
  activeTab: TabState | undefined;
  onNavigate: (address: string) => void;
  onToggleBookmark: () => void;
  onResetZoom: () => void;
  /** A lista de sugestões cobre a página: o principal precisa tirar a página da frente. */
  onSuggestionsOpenChange: (open: boolean) => void;
};

/** Endereço que a barra mostra para a aba: vazio na nova guia. */
function displayedAddress(activeTab: TabState | undefined): string {
  return activeTab?.isNewTab ? '' : (activeTab?.url ?? '');
}

function SecurityIcon({ url }: { url: string }) {
  if (!url) return <Search size={17} className="address-security" />;
  if (url.startsWith('https://')) {
    return (
      <LockKeyhole size={15} className="address-security secure" aria-label={t.addressBar.secure} />
    );
  }
  return <Globe2 size={16} className="address-security" aria-label={t.addressBar.insecure} />;
}

export function AddressBar({
  activeTab,
  onNavigate,
  onToggleBookmark,
  onResetZoom,
  onSuggestionsOpenChange,
}: AddressBarProps) {
  const shownAddress = displayedAddress(activeTab);
  const syncKey = `${activeTab?.id ?? 0}|${shownAddress}`;
  const [address, setAddress] = useState(shownAddress);
  const [syncedKey, setSyncedKey] = useState(syncKey);
  const inputRef = useRef<HTMLInputElement>(null);
  /** O usuário digitou algo desde que a barra mostrou o endereço: só então há sugestões. */
  const [editing, setEditing] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const suggestions = useAddressSuggestions(editing ? address : null);
  const listOpen = editing && suggestions.length > 0;
  const listId = useId();

  // Quando a aba ativa troca de página ou de aba, a barra volta a mostrar o endereço real.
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

  useEffect(
    () =>
      window.glove.browser.onFocusAddress(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }),
    [],
  );

  function go(target: string): void {
    setEditing(false);
    setHighlighted(-1);
    onNavigate(target);
    inputRef.current?.blur();
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const chosen = listOpen ? suggestions[highlighted] : undefined;
    // A barra mostra o endereço escolhido mesmo se for a página que já está aberta.
    if (chosen) setAddress(chosen.url);
    go(chosen ? chosen.url : address);
  }

  function moveHighlight(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Escape' && listOpen) {
      event.preventDefault();
      setEditing(false);
      return;
    }
    if (!listOpen || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    // -1 é o texto digitado: dá para voltar a ele depois de passar pelas sugestões.
    setHighlighted((current) => {
      const next = current + step;
      if (next < -1) return suggestions.length - 1;
      return next >= suggestions.length ? -1 : next;
    });
  }

  return (
    <form className="address-bar" onSubmit={submit}>
      <SecurityIcon url={activeTab?.url ?? ''} />
      <input
        ref={inputRef}
        value={address}
        onChange={(event) => {
          setAddress(event.target.value);
          setEditing(true);
          setHighlighted(-1);
        }}
        onFocus={(event) => {
          event.target.select();
        }}
        onBlur={() => {
          setEditing(false);
        }}
        onKeyDown={moveHighlight}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={listOpen}
        aria-controls={listId}
        aria-activedescendant={
          listOpen && highlighted >= 0 ? `${listId}-${String(highlighted)}` : undefined
        }
        spellCheck={false}
        autoComplete="off"
        placeholder={t.addressBar.placeholder}
        aria-label={t.addressBar.label}
      />
      {address && (
        <button
          type="button"
          className="address-clear"
          title={t.addressBar.clear}
          aria-label={t.addressBar.clear}
          onClick={() => {
            setAddress('');
            inputRef.current?.focus();
          }}
        >
          <X size={15} />
        </button>
      )}
      {activeTab && activeTab.zoom !== 1 && (
        <button
          type="button"
          className="address-zoom"
          title={t.addressBar.resetZoom}
          aria-label={t.addressBar.zoomLabel(Math.round(activeTab.zoom * 100))}
          onClick={onResetZoom}
        >
          {Math.round(activeTab.zoom * 100)}%
        </button>
      )}
      {listOpen && (
        <ul
          className="address-suggestions"
          id={listId}
          role="listbox"
          aria-label={t.addressBar.suggestions}
        >
          {suggestions.map((suggestion, index) => (
            <li
              key={suggestion.url}
              id={`${listId}-${String(index)}`}
              role="option"
              aria-selected={index === highlighted}
              className={index === highlighted ? 'highlighted' : undefined}
              // Não tira o foco do campo antes do clique valer.
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onClick={() => {
                setAddress(suggestion.url);
                go(suggestion.url);
              }}
            >
              {suggestion.source === 'bookmark' ? (
                <Star size={14} aria-label={t.addressBar.fromBookmarks} />
              ) : (
                <History size={14} aria-label={t.addressBar.fromHistory} />
              )}
              <span className="address-suggestion-title">{suggestion.title || suggestion.url}</span>
              <span className="address-suggestion-url">{suggestion.url}</span>
            </li>
          ))}
        </ul>
      )}
      {activeTab && !activeTab.isNewTab && !activeTab.error && (
        <button
          type="button"
          className={activeTab.isBookmarked ? 'address-star bookmarked' : 'address-star'}
          title={activeTab.isBookmarked ? t.addressBar.unbookmark : t.addressBar.bookmark}
          aria-label={t.addressBar.bookmarkLabel}
          aria-pressed={activeTab.isBookmarked}
          onClick={onToggleBookmark}
        >
          <Star size={16} fill={activeTab.isBookmarked ? 'currentColor' : 'none'} />
        </button>
      )}
    </form>
  );
}
