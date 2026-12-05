import { Globe2, Moon, RotateCw, Volume2, VolumeX, X } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { TabState } from '../../../contracts/browser-state';
import { t } from '../../i18n';
import { MediaCaptureIndicator } from '../media-capture/MediaCaptureIndicator';
import { tabTitle } from './tab-title';
import type { TabDragHandlers } from './use-tab-drag';

type TabItemProps = {
  tab: TabState;
  selected: boolean;
  dragging: boolean;
  /** Onde a aba arrastada cairia, se for junto desta. */
  marker: 'before' | 'after' | null;
  drag: (data: string) => TabDragHandlers;
  /** Guarda o elemento do `role="tab"`, para o teclado mover o foco entre as abas. */
  register: (element: HTMLDivElement | null) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  /** `split`: Ctrl+clique, que põe a aba ao lado da ativa (FEAT-123). */
  onActivate: (split: boolean) => void;
  /** A aba é uma das metades da tela dividida (FEAT-123). */
  inSplit: boolean;
  onClose: () => void;
  /** Recebe o id da aba (FEAT-077). */
  onToggleMute: (tabId: number) => void;
  /** Botão direito ou tecla de menu na aba (FEAT-090). */
  onShowMenu: () => void;
  /** Mouse ou foco parou na aba: a dica dela abre (FEAT-118). */
  onHover: (element: HTMLElement) => void;
  onHoverEnd: () => void;
  /** A dica aberta é desta aba: o leitor de tela a lê como descrição. */
  describedBy: string | undefined;
};

function TabIcon({ tab }: { tab: TabState }) {
  if (tab.isLoading) return <RotateCw className="spin" size={14} />;
  if (tab.isSuspended) return <Moon size={14} aria-hidden="true" />;
  // O ícone já vem reduzido, em `data:` (FEAT-089): a interface não pede nada à rede.
  if (tab.favicon) {
    return <img className="tab-favicon" src={tab.favicon} alt="" width={14} height={14} />;
  }
  return <Globe2 size={14} />;
}

/**
 * Alto-falante da aba que toca som ou foi silenciada (FEAT-077); um clique silencia ou devolve.
 * Como o de fechar, é só para o mouse: o teclado usa Ctrl+M na aba ativa, e o leitor de tela ouve
 * o estado na descrição da aba.
 */
function MuteButton({
  tab,
  title,
  onToggle,
}: {
  tab: TabState;
  title: string;
  onToggle: () => void;
}) {
  if (!tab.audible && !tab.muted) return null;
  return (
    <button
      type="button"
      className={tab.muted ? 'tab-audio muted' : 'tab-audio'}
      tabIndex={-1}
      aria-hidden="true"
      title={tab.muted ? t.tabs.unmute(title) : t.tabs.mute(title)}
      data-testid="tab-audio"
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      {tab.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
    </button>
  );
}

function tabDescription(tab: TabState, inSplit: boolean): string | undefined {
  const parts = [
    tab.pinned && t.tabs.pinnedDescription,
    inSplit && t.tabs.splitDescription,
    tab.muted ? t.tabs.mutedDescription : tab.audible && t.tabs.audibleDescription,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : undefined;
}

/** O botão de fechar; a aba fixada não tem, para não fechar por engano (FEAT-090). */
function CloseButton({
  tab,
  title,
  onClose,
}: {
  tab: TabState;
  title: string;
  onClose: () => void;
}) {
  if (tab.pinned) return null;
  return (
    <button
      type="button"
      className="close-tab"
      // Só para o mouse: a lista de abas só pode ter abas. Teclado e leitor de tela
      // fecham com Delete (anunciado em `aria-keyshortcuts`) ou Ctrl+W.
      tabIndex={-1}
      aria-hidden="true"
      title={t.tabs.close(title)}
      onClick={(event) => {
        event.stopPropagation();
        onClose();
      }}
    >
      <X size={14} />
    </button>
  );
}

function tabClasses(
  tab: TabState,
  {
    selected,
    dragging,
    marker,
    inSplit,
  }: Pick<TabItemProps, 'selected' | 'dragging' | 'marker' | 'inSplit'>,
): string {
  return [
    'tab',
    selected && 'selected',
    inSplit && 'in-split',
    tab.isSuspended && 'suspended',
    tab.pinned && 'pinned',
    dragging && 'dragging',
    marker && `drop-${marker}`,
  ]
    .filter(Boolean)
    .join(' ');
}

/** Uma aba da faixa: o `role="tab"` e o botão de fechar ao lado dele. */
export function TabItem({
  tab,
  selected,
  dragging,
  marker,
  drag,
  register,
  onKeyDown,
  onActivate,
  inSplit,
  onClose,
  onToggleMute,
  onShowMenu,
  onHover,
  onHoverEnd,
  describedBy,
}: TabItemProps) {
  const title = tabTitle(tab);
  return (
    // O botão de fechar fica fora do `role="tab"`: controle dentro de controle confunde
    // o leitor de tela (WCAG 4.1.2).
    <div
      role="presentation"
      className={tabClasses(tab, { selected, dragging, marker, inSplit })}
      draggable
      {...drag(tab.url || title)}
      onClick={(event) => {
        onActivate(event.ctrlKey || event.metaKey);
      }}
      onMouseEnter={(event) => {
        onHover(event.currentTarget);
      }}
      onMouseLeave={onHoverEnd}
      // Botão do meio fecha a aba, como nos outros navegadores (RF-NAV-02).
      onMouseDown={(event) => {
        onHoverEnd();
        if (event.button === 1) event.preventDefault();
      }}
      onAuxClick={(event) => {
        if (event.button !== 1 || tab.pinned) return;
        event.preventDefault();
        onClose();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onShowMenu();
      }}
    >
      <div
        ref={register}
        role="tab"
        data-suspended={tab.isSuspended}
        aria-selected={selected}
        aria-keyshortcuts={tab.pinned ? undefined : 'Delete'}
        aria-description={tabDescription(tab, inSplit)}
        aria-describedby={describedBy}
        tabIndex={selected ? 0 : -1}
        className="tab-main"
        onKeyDown={onKeyDown}
        onFocus={(event) => {
          onHover(event.currentTarget.parentElement ?? event.currentTarget);
        }}
        onBlur={onHoverEnd}
      >
        <TabIcon tab={tab} />
        <span className={tab.pinned ? 'tab-label visually-hidden' : 'tab-label'}>{title}</span>
        <MediaCaptureIndicator kinds={tab.mediaCapture} variant="tab" />
      </div>
      <MuteButton
        tab={tab}
        title={title}
        onToggle={() => {
          onToggleMute(tab.id);
        }}
      />
      <CloseButton tab={tab} title={title} onClose={onClose} />
    </div>
  );
}
