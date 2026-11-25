import { Globe2, Moon, RotateCw, X } from 'lucide-react';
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
};

function TabIcon({ tab }: { tab: TabState }) {
  if (tab.isLoading) return <RotateCw className="spin" size={14} />;
  if (tab.isSuspended) return <Moon size={14} aria-hidden="true" />;
  return <Globe2 size={14} />;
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
        tabIndex={selected ? 0 : -1}
        className="tab-main"
        onKeyDown={onKeyDown}
      >
        <TabIcon tab={tab} />
        <span className="tab-label">{title}</span>
        <MediaCaptureIndicator kinds={tab.mediaCapture} variant="tab" />
      </div>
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
