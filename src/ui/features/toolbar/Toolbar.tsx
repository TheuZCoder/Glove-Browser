import { PageStatusChips, type PageAction } from './PageStatusChips';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  EyeOff,
  Gamepad2,
  Globe,
  History,
  Home,
  MonitorUp,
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
import { HistoryButton } from './HistoryButton';

type ToolbarProps = {
  activeTab: TabState | undefined;
  /** As páginas da janela saem pelo proxy (FEAT-033). */
  proxied: boolean;
  onBack: () => void;
  onForward: () => void;
  /** Lista de páginas do Voltar ou do Avançar (FEAT-158). */
  onShowHistoryList: (direction: 'back' | 'forward') => void;
  onReload: () => void;
  onStop: () => void;
  onHome: () => void;
  onNavigate: (address: string) => void;
  /** A sugestão "Ir para a aba" (FEAT-088). */
  onSwitchToTab: (tabId: number) => void;
  onOpenPrivateWindow: () => void;
  /** Janela que sai pela rede Tor (FEAT-035). */
  onOpenTorWindow: () => void;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenBookmarks: () => void;
  onToggleBookmark: () => void;
  onResetZoom: () => void;
  /** Modo leitura da aba ativa (FEAT-086). */
  onOpenReader: () => void;
  /** Modo mini do vídeo da página (FEAT-125). */
  onToggleMiniPlayer: () => void;
  /** Desfaz o que o Glove está fazendo com a página (Fase 8). */
  onPageAction: (action: PageAction) => void;
  onSuggestionsOpenChange: (open: boolean) => void;
  /** Modo tela compartilhada (FEAT-061). */
  presenting: boolean;
  onTogglePresenting: () => void;
  gameMode: boolean;
  onToggleGameMode: () => void;
  /** Barra de busca na página, quando aberta (FEAT-010). */
  findBar: ReactNode;
  /** Conteúdo à direita da barra de endereço (painel de proteção). */
  trailing: ReactNode;
};

type ToolButtonProps = {
  /** A dica ao passar o mouse; costuma trazer o atalho. */
  title: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
};

/** Um botão de ícone da barra. */
function ToolButton({ title, label, onClick, disabled, className, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      className={className ? `icon-button ${className}` : 'icon-button'}
      title={title}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Voltar, avançar, recarregar (ou parar) e página inicial. */
function NavControls(props: ToolbarProps) {
  const { activeTab } = props;
  const isLoading = activeTab?.isLoading ?? false;
  const text = t.toolbar;
  return (
    <div className="nav-controls">
      <HistoryButton
        title={text.backShortcut}
        label={text.back}
        disabled={!activeTab?.canGoBack}
        onClick={props.onBack}
        onShowList={() => {
          props.onShowHistoryList('back');
        }}
      >
        <ArrowLeft size={19} />
      </HistoryButton>
      <HistoryButton
        title={text.forwardShortcut}
        label={text.forward}
        disabled={!activeTab?.canGoForward}
        onClick={props.onForward}
        onShowList={() => {
          props.onShowHistoryList('forward');
        }}
      >
        <ArrowRight size={19} />
      </HistoryButton>
      <ToolButton
        title={isLoading ? text.stop : text.reloadShortcut}
        label={isLoading ? text.stop : text.reload}
        onClick={isLoading ? props.onStop : props.onReload}
      >
        {isLoading ? <X size={17} /> : <RotateCw size={17} />}
      </ToolButton>
      <ToolButton
        className="home-button"
        title={text.home}
        label={text.home}
        onClick={props.onHome}
      >
        <Home size={18} />
      </ToolButton>
    </div>
  );
}

function ProxyIndicator() {
  return (
    <span
      className="proxy-indicator"
      role="img"
      aria-label={t.toolbar.proxied}
      title={t.toolbar.proxied}
      data-testid="proxy-indicator"
    >
      <Network size={16} aria-hidden="true" />
    </span>
  );
}

export function Toolbar(props: ToolbarProps) {
  const { activeTab } = props;
  const text = t.toolbar;

  return (
    <div className="toolbar">
      <NavControls {...props} />
      <AddressBar
        activeTab={activeTab}
        onNavigate={props.onNavigate}
        onSwitchToTab={props.onSwitchToTab}
        onToggleBookmark={props.onToggleBookmark}
        onResetZoom={props.onResetZoom}
        onOpenReader={props.onOpenReader}
        onToggleMiniPlayer={props.onToggleMiniPlayer}
        onSuggestionsOpenChange={props.onSuggestionsOpenChange}
      />
      {activeTab && <MediaCaptureIndicator kinds={activeTab.mediaCapture} variant="toolbar" />}
      {activeTab && <PageStatusChips status={activeTab.pageStatus} onAction={props.onPageAction} />}
      {props.proxied && <ProxyIndicator />}
      {props.findBar}
      <button
        type="button"
        className={
          props.presenting
            ? 'icon-button presenting-button active'
            : 'icon-button presenting-button'
        }
        title={text.presentingShortcut}
        aria-label={text.presenting}
        aria-pressed={props.presenting}
        onClick={props.onTogglePresenting}
      >
        <MonitorUp size={18} aria-hidden="true" />
        {props.presenting && <span>{text.presentingOn}</span>}
      </button>
      <button
        type="button"
        className={props.gameMode ? 'icon-button game-mode-button active' : 'icon-button'}
        title={text.gameModeShortcut}
        aria-label={text.gameMode}
        aria-pressed={props.gameMode}
        onClick={props.onToggleGameMode}
      >
        <Gamepad2 size={18} aria-hidden="true" />
        {props.gameMode && <span>{text.gameModeOn}</span>}
      </button>
      <ToolButton
        title={text.privateWindowShortcut}
        label={text.privateWindow}
        onClick={props.onOpenPrivateWindow}
      >
        <EyeOff size={18} />
      </ToolButton>
      <ToolButton title={text.torWindow} label={text.torWindow} onClick={props.onOpenTorWindow}>
        <Globe size={18} />
      </ToolButton>
      <ToolButton
        title={text.bookmarksShortcut}
        label={text.bookmarks}
        onClick={props.onOpenBookmarks}
      >
        <BookMarked size={18} />
      </ToolButton>
      <ToolButton title={text.historyShortcut} label={text.history} onClick={props.onOpenHistory}>
        <History size={18} />
      </ToolButton>
      <ToolButton title={text.settings} label={text.settings} onClick={props.onOpenSettings}>
        <Settings size={18} />
      </ToolButton>
      {props.trailing}
    </div>
  );
}
