import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  EyeOff,
  Globe,
  History,
  Home,
  Network,
  RotateCw,
  Settings,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { MediaCaptureIndicator } from '../media-capture/MediaCaptureIndicator';
import { AddressBar } from './AddressBar';

type ToolbarProps = {
  activeTab: TabState | undefined;
  /** As páginas da janela saem pelo proxy (FEAT-033). */
  proxied: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onStop: () => void;
  onHome: () => void;
  onNavigate: (address: string) => void;
  onOpenPrivateWindow: () => void;
  /** Janela que sai pela rede Tor (FEAT-035). */
  onOpenTorWindow: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenBookmarks: () => void;
  onToggleBookmark: () => void;
  onResetZoom: () => void;
  onSuggestionsOpenChange: (open: boolean) => void;
  /** Barra de busca na página, quando aberta (FEAT-010). */
  findBar: ReactNode;
  /** Conteúdo à direita da barra de endereço (painel de proteção). */
  trailing: ReactNode;
};

export function Toolbar(props: ToolbarProps) {
  const { activeTab } = props;
  const isLoading = activeTab?.isLoading ?? false;

  return (
    <div className="toolbar">
      <div className="nav-controls">
        <button
          type="button"
          className="icon-button"
          title={t.toolbar.backShortcut}
          aria-label={t.toolbar.back}
          disabled={!activeTab?.canGoBack}
          onClick={props.onBack}
        >
          <ArrowLeft size={19} />
        </button>
        <button
          type="button"
          className="icon-button"
          title={t.toolbar.forwardShortcut}
          aria-label={t.toolbar.forward}
          disabled={!activeTab?.canGoForward}
          onClick={props.onForward}
        >
          <ArrowRight size={19} />
        </button>
        <button
          type="button"
          className="icon-button"
          title={isLoading ? t.toolbar.stop : t.toolbar.reloadShortcut}
          aria-label={isLoading ? t.toolbar.stop : t.toolbar.reload}
          onClick={isLoading ? props.onStop : props.onReload}
        >
          {isLoading ? <X size={17} /> : <RotateCw size={17} />}
        </button>
        <button
          type="button"
          className="icon-button home-button"
          title={t.toolbar.home}
          aria-label={t.toolbar.home}
          onClick={props.onHome}
        >
          <Home size={18} />
        </button>
      </div>
      <AddressBar
        activeTab={activeTab}
        onNavigate={props.onNavigate}
        onToggleBookmark={props.onToggleBookmark}
        onResetZoom={props.onResetZoom}
        onSuggestionsOpenChange={props.onSuggestionsOpenChange}
      />
      {activeTab && <MediaCaptureIndicator kinds={activeTab.mediaCapture} variant="toolbar" />}
      {props.proxied && (
        <span
          className="proxy-indicator"
          role="img"
          aria-label={t.toolbar.proxied}
          title={t.toolbar.proxied}
          data-testid="proxy-indicator"
        >
          <Network size={16} aria-hidden="true" />
        </span>
      )}
      {props.findBar}
      <button
        type="button"
        className="icon-button"
        title={t.toolbar.privateWindowShortcut}
        aria-label={t.toolbar.privateWindow}
        onClick={props.onOpenPrivateWindow}
      >
        <EyeOff size={18} />
      </button>
      <button
        type="button"
        className="icon-button"
        title={t.toolbar.torWindow}
        aria-label={t.toolbar.torWindow}
        onClick={props.onOpenTorWindow}
      >
        <Globe size={18} />
      </button>
      <button
        type="button"
        className="icon-button"
        title={t.toolbar.bookmarksShortcut}
        aria-label={t.toolbar.bookmarks}
        onClick={props.onOpenBookmarks}
      >
        <BookMarked size={18} />
      </button>
      <button
        type="button"
        className="icon-button"
        title={t.toolbar.historyShortcut}
        aria-label={t.toolbar.history}
        onClick={props.onOpenHistory}
      >
        <History size={18} />
      </button>
      <button
        type="button"
        className="icon-button"
        title={t.toolbar.settings}
        aria-label={t.toolbar.settings}
        onClick={props.onOpenSettings}
      >
        <Settings size={18} />
      </button>
      {props.trailing}
    </div>
  );
}
