import { BookOpen, Globe2, LockKeyhole, PictureInPicture2, Search, Star, X } from 'lucide-react';
import { useEffect, useId, useRef, type MouseEvent, type SubmitEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import type { AddressSuggestion } from '../../../contracts/suggestions';
import { t } from '../../i18n';
import { LookalikeWarning } from '../../shared/LookalikeWarning';
import { SuggestionList } from './SuggestionList';
import { useAddressInput } from './use-address-input';
import { useCompletionSelection } from './use-completion-selection';

type AddressBarProps = {
  activeTab: TabState | undefined;
  onNavigate: (address: string) => void;
  /** Vai para a aba aberta que a sugestão apontou (FEAT-088). */
  onSwitchToTab: (tabId: number) => void;
  onToggleBookmark: () => void;
  onResetZoom: () => void;
  /** Modo leitura da página (FEAT-086). */
  onOpenReader: () => void;
  /** Abre ou fecha o modo mini do vídeo da página (FEAT-125). */
  onToggleMiniPlayer: () => void;
  /** A lista de sugestões cobre a página: o principal precisa tirar a página da frente. */
  onSuggestionsOpenChange: (open: boolean) => void;
};

/**
 * O menu nativo da barra (FEAT-144), com "Colar e ir", no lugar do menu genérico dos campos. A
 * tecla de menu e Shift+F10 também chegam aqui.
 */
function showAddressMenu(event: MouseEvent<HTMLInputElement>): void {
  event.preventDefault();
  const field = event.currentTarget;
  void window.glove.tabs.showAddressMenu({
    hasSelection: field.selectionStart !== field.selectionEnd,
    hasText: field.value !== '',
  });
}

function SecurityIcon({ tab }: { tab: TabState | undefined }) {
  const url = tab?.url ?? '';
  if (tab?.lookalike) return <LookalikeWarning lookalike={tab.lookalike} />;
  if (!url) return <Search size={17} className="address-security" />;
  if (url.startsWith('https://')) {
    return (
      <LockKeyhole size={15} className="address-security secure" aria-label={t.addressBar.secure} />
    );
  }
  return <Globe2 size={16} className="address-security" aria-label={t.addressBar.insecure} />;
}

function ClearButton({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      className="address-clear"
      title={t.addressBar.clear}
      aria-label={t.addressBar.clear}
      onClick={onClear}
    >
      <X size={15} />
    </button>
  );
}

/** O zoom da página, quando não é 100%; clicar volta ao normal (FEAT-022). */
function ZoomButton({ zoom, onReset }: { zoom: number; onReset: () => void }) {
  const percent = Math.round(zoom * 100);
  return (
    <button
      type="button"
      className="address-zoom"
      title={t.addressBar.resetZoom}
      aria-label={t.addressBar.zoomLabel(percent)}
      onClick={onReset}
    >
      {percent}%
    </button>
  );
}

/** Modo leitura (FEAT-086): o artigo no lugar da página, que sai da memória. */
function ReaderButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="address-reader"
      title={t.addressBar.readerShortcut}
      aria-label={t.addressBar.reader}
      onClick={onOpen}
    >
      <BookOpen size={16} aria-hidden="true" />
    </button>
  );
}

/** Modo mini (FEAT-125): só aparece com um vídeo tocando ou já flutuando. */
function MiniPlayerButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={open ? 'address-mini-player open' : 'address-mini-player'}
      title={open ? t.addressBar.miniPlayerClose : t.addressBar.miniPlayerOpen}
      aria-label={t.addressBar.miniPlayer}
      aria-pressed={open}
      onClick={onToggle}
    >
      <PictureInPicture2 size={16} aria-hidden="true" />
    </button>
  );
}

type PageButtonsProps = Pick<
  AddressBarProps,
  'onOpenReader' | 'onToggleBookmark' | 'onToggleMiniPlayer'
> & { tab: TabState };

/** Modo mini, modo leitura e favoritar, só numa página carregada. */
function PageButtons({
  tab,
  onOpenReader,
  onToggleBookmark,
  onToggleMiniPlayer,
}: PageButtonsProps) {
  if (tab.isNewTab || tab.error) return null;
  return (
    <>
      {tab.miniPlayer !== 'none' && (
        <MiniPlayerButton open={tab.miniPlayer === 'open'} onToggle={onToggleMiniPlayer} />
      )}
      {!tab.isSuspended && <ReaderButton onOpen={onOpenReader} />}
      <BookmarkStar bookmarked={tab.isBookmarked} onToggle={onToggleBookmark} />
    </>
  );
}

/** A estrela de favoritar a página (FEAT-020). */
function BookmarkStar({ bookmarked, onToggle }: { bookmarked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={bookmarked ? 'address-star bookmarked' : 'address-star'}
      title={bookmarked ? t.addressBar.unbookmark : t.addressBar.bookmark}
      aria-label={t.addressBar.bookmarkLabel}
      aria-pressed={bookmarked}
      onClick={onToggle}
    >
      <Star size={16} fill={bookmarked ? 'currentColor' : 'none'} />
    </button>
  );
}

/** Abre o escolhido; o site que já está aberto vai para a aba, sem abrir outra (FEAT-088). */
function choose(
  chosen: AddressSuggestion | undefined,
  input: ReturnType<typeof useAddressInput>,
  actions: Pick<AddressBarProps, 'onNavigate' | 'onSwitchToTab'>,
): void {
  if (chosen?.source === 'tab') {
    input.stopEditing();
    actions.onSwitchToTab(chosen.tabId);
  } else {
    actions.onNavigate(input.commit(chosen?.url));
  }
}

export function AddressBar({
  activeTab,
  onNavigate,
  onSwitchToTab,
  onResetZoom,
  onSuggestionsOpenChange,
  ...pageActions
}: AddressBarProps) {
  const input = useAddressInput(activeTab, onSuggestionsOpenChange);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(
    () =>
      window.glove.browser.onFocusAddress(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }),
    [],
  );

  useCompletionSelection(inputRef, input.completion, input.address.length);

  function go(chosen?: AddressSuggestion): void {
    choose(chosen, input, { onNavigate, onSwitchToTab });
    inputRef.current?.blur();
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    go(input.highlightedSuggestion());
  }

  return (
    <form className="address-bar" onSubmit={submit}>
      <SecurityIcon tab={activeTab} />
      <input
        ref={inputRef}
        value={input.value}
        onChange={(event) => {
          input.type(event.target.value, (event.nativeEvent as InputEvent).inputType);
        }}
        onFocus={(event) => {
          event.target.select();
        }}
        onBlur={input.stopEditing}
        onKeyDown={input.onKeyDown}
        onContextMenu={showAddressMenu}
        role="combobox"
        aria-autocomplete="both"
        aria-expanded={input.listOpen}
        aria-controls={listId}
        aria-activedescendant={
          input.listOpen && input.highlighted >= 0
            ? `${listId}-${String(input.highlighted)}`
            : undefined
        }
        spellCheck={false}
        autoComplete="off"
        placeholder={t.addressBar.placeholder}
        aria-label={t.addressBar.label}
      />
      {input.address && (
        <ClearButton
          onClear={() => {
            input.clear();
            inputRef.current?.focus();
          }}
        />
      )}
      {activeTab && activeTab.zoom !== 1 && (
        <ZoomButton zoom={activeTab.zoom} onReset={onResetZoom} />
      )}
      {input.listOpen && (
        <SuggestionList
          id={listId}
          suggestions={input.suggestions}
          highlighted={input.highlighted}
          onChoose={go}
        />
      )}
      {activeTab && <PageButtons tab={activeTab} {...pageActions} />}
    </form>
  );
}
