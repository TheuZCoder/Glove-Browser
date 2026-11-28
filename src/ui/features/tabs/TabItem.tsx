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
  onActivate: () => void;
  onClose: () => void;
  /** Recebe o id da aba (FEAT-077). */
  onToggleMute: (tabId: number) => void;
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

function audioDescription(tab: TabState): string | undefined {
  if (tab.muted) return t.tabs.mutedDescription;
  return tab.audible ? t.tabs.audibleDescription : undefined;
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
  onClose,
  onToggleMute,
}: TabItemProps) {
  const title = tabTitle(tab);
  const classes = [
    'tab',
    selected && 'selected',
    tab.isSuspended && 'suspended',
    dragging && 'dragging',
    marker && `drop-${marker}`,
  ];
  return (
    // O botão de fechar fica fora do `role="tab"`: controle dentro de controle confunde
    // o leitor de tela (WCAG 4.1.2).
    <div
      role="presentation"
      className={classes.filter(Boolean).join(' ')}
      draggable
      {...drag(tab.url || title)}
      onClick={onActivate}
      // Botão do meio fecha a aba, como nos outros navegadores (RF-NAV-02).
      onMouseDown={(event) => {
        if (event.button === 1) event.preventDefault();
      }}
      onAuxClick={(event) => {
        if (event.button !== 1) return;
        event.preventDefault();
        onClose();
      }}
      title={tab.isSuspended ? t.tabs.suspended(tab.url) : tab.url || title}
    >
      <div
        ref={register}
        role="tab"
        data-suspended={tab.isSuspended}
        aria-selected={selected}
        aria-keyshortcuts="Delete"
        aria-description={audioDescription(tab)}
        tabIndex={selected ? 0 : -1}
        className="tab-main"
        onKeyDown={onKeyDown}
      >
        <TabIcon tab={tab} />
        <span className="tab-label">{title}</span>
        <MediaCaptureIndicator kinds={tab.mediaCapture} variant="tab" />
      </div>
      <MuteButton
        tab={tab}
        title={title}
        onToggle={() => {
          onToggleMute(tab.id);
        }}
      />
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
    </div>
  );
}
