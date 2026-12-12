import { Ban, Download, FolderOpen, Pause, Play, RotateCw } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { DownloadState } from '../../../contracts/downloads';
import { t } from '../../i18n';
import { PopoverHead, usePopover } from '../../shared/popover';
import { focusWasLost } from '../../shared/use-focus-after-removal';
import { formatBytes } from './format-bytes';

type DownloadsProps = {
  downloads: readonly DownloadState[];
  onPause: (id: number) => void;
  onResume: (id: number) => void;
  onCancel: (id: number) => void;
  /** Baixa de novo o que falhou ou foi cancelado (FEAT-155). */
  onRetry: (id: number) => void;
  onShowInFolder: (id: number) => void;
  onClear: () => void;
  /** Avisado quando a lista abre ou fecha, para a página sair da frente (BUG-001). */
  onOpenChange: (open: boolean) => void;
};

const ACTIVE = new Set<DownloadState['state']>(['progressing', 'paused']);

/**
 * Botão de downloads na barra e a lista da sessão (FEAT-016, RF-DAT-03). Aparece no primeiro
 * download e abre sozinho quando um novo começa, para o usuário ver para onde o arquivo foi.
 */
export function Downloads(props: DownloadsProps) {
  const { downloads, onOpenChange } = props;
  const [open, setOpen] = useState(false);
  const newestId = downloads[0]?.id ?? 0;
  const [seenId, setSeenId] = useState(newestId);
  if (newestId !== seenId) {
    setSeenId(newestId);
    if (newestId > seenId) setOpen(true);
  }
  const isOpen = open && downloads.length > 0;
  const active = downloads.filter((item) => ACTIVE.has(item.state)).length;

  usePopover(isOpen, setOpen, onOpenChange);
  const { listRef, onRetry } = useFocusAfterRetry(downloads, props.onRetry);

  if (downloads.length === 0) return null;

  return (
    <div className="protection-wrap">
      <button
        type="button"
        className="icon-button downloads-button"
        title={t.downloads.title}
        aria-label={t.downloads.buttonLabel(active)}
        aria-expanded={isOpen}
        onClick={() => {
          setOpen(!isOpen);
        }}
      >
        <Download size={18} />
        {active > 0 && <span className="blocked-badge downloads-badge">{active}</span>}
      </button>
      {isOpen && (
        <div className="protection-popover" role="dialog" aria-label={t.downloads.title}>
          <PopoverHead
            icon={<Download size={21} />}
            iconClass="downloads-shield"
            title={t.downloads.title}
            subtitle={t.downloads.subtitle}
            closeLabel={t.downloads.close}
            onClose={() => {
              setOpen(false);
            }}
          />
          <ul className="downloads-list" ref={listRef}>
            {downloads.map((item) => (
              <DownloadRow key={item.id} item={item} {...props} onRetry={onRetry} />
            ))}
          </ul>
          <div className="popover-foot downloads-foot">
            <button type="button" className="popup-open" onClick={props.onClear}>
              {t.downloads.clear}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Depois de "baixar de novo" (FEAT-155), o download novo toma o lugar da linha velha e o botão
 * apertado some. O foco do teclado vai para o primeiro botão do download novo (pausar), em vez
 * de cair no começo da janela. Só reage quando a lista muda; nada fica rodando.
 */
function useFocusAfterRetry(downloads: readonly DownloadState[], retry: (id: number) => void) {
  const listRef = useRef<HTMLUListElement>(null);
  const retried = useRef<number | null>(null);
  useLayoutEffect(() => {
    const id = retried.current;
    if (id === null || downloads.some((item) => item.id === id)) return;
    retried.current = null;
    if (focusWasLost()) listRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [downloads]);
  const onRetry = (id: number) => {
    retried.current = id;
    retry(id);
  };
  return { listRef, onRetry };
}

function DownloadRow({ item, ...actions }: { item: DownloadState } & DownloadsProps) {
  const { id, fileName, state, receivedBytes, totalBytes, canResume, canRetry } = item;
  const percent =
    totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : null;
  return (
    <li className={`download-row download-${state}`} aria-label={fileName}>
      <div className="download-info">
        <span className="download-name" title={fileName}>
          {fileName}
        </span>
        <small className="download-status">{t.downloads.status(item, formatBytes)}</small>
        {ACTIVE.has(state) && (
          <div
            className="download-bar"
            role="progressbar"
            aria-label={t.downloads.progressLabel(fileName)}
            aria-valuemin={0}
            aria-valuemax={100}
            {...(percent !== null && { 'aria-valuenow': percent })}
          >
            <div className="download-bar-fill" style={{ width: `${String(percent ?? 100)}%` }} />
          </div>
        )}
      </div>
      <div className="download-actions">
        {state === 'progressing' && (
          <IconAction
            label={t.downloads.pause(fileName)}
            onClick={() => {
              actions.onPause(id);
            }}
          >
            <Pause size={14} />
          </IconAction>
        )}
        {(state === 'paused' || (state === 'interrupted' && canResume)) && (
          <IconAction
            label={t.downloads.resume(fileName)}
            onClick={() => {
              actions.onResume(id);
            }}
          >
            <Play size={14} />
          </IconAction>
        )}
        {ACTIVE.has(state) && (
          <IconAction
            label={t.downloads.cancel(fileName)}
            onClick={() => {
              actions.onCancel(id);
            }}
          >
            <Ban size={14} />
          </IconAction>
        )}
        {canRetry && (
          <IconAction
            label={t.downloads.retry(fileName)}
            onClick={() => {
              actions.onRetry(id);
            }}
          >
            <RotateCw size={14} />
          </IconAction>
        )}
        {state === 'completed' && (
          <IconAction
            label={t.downloads.showInFolder(fileName)}
            onClick={() => {
              actions.onShowInFolder(id);
            }}
          >
            <FolderOpen size={14} />
          </IconAction>
        )}
      </div>
    </li>
  );
}

function IconAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="download-action"
      title={label}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
