import { Globe2, LockKeyhole, Search, Star, X } from 'lucide-react';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';

type AddressBarProps = {
  activeTab: TabState | undefined;
  onNavigate: (address: string) => void;
  onToggleBookmark: () => void;
  onResetZoom: () => void;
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
}: AddressBarProps) {
  const shownAddress = displayedAddress(activeTab);
  const syncKey = `${activeTab?.id ?? 0}|${shownAddress}`;
  const [address, setAddress] = useState(shownAddress);
  const [syncedKey, setSyncedKey] = useState(syncKey);
  const inputRef = useRef<HTMLInputElement>(null);

  // Quando a aba ativa troca de página ou de aba, a barra volta a mostrar o endereço real.
  // Ajustar o estado durante a renderização evita um efeito e mantém o foco do campo.
  if (syncedKey !== syncKey) {
    setSyncedKey(syncKey);
    setAddress(shownAddress);
  }

  useEffect(
    () =>
      window.glove.browser.onFocusAddress(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }),
    [],
  );

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    onNavigate(address);
    inputRef.current?.blur();
  }

  return (
    <form className="address-bar" onSubmit={submit}>
      <SecurityIcon url={activeTab?.url ?? ''} />
      <input
        ref={inputRef}
        value={address}
        onChange={(event) => {
          setAddress(event.target.value);
        }}
        onFocus={(event) => {
          event.target.select();
        }}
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
