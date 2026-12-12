import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { shell, type DownloadItem, type Session, type WebContents } from 'electron';
import type { DownloadList } from '../../application/download-list';
import { downloadWarningOf, type DownloadWarning } from '../../domain/downloads/disguised-download';
import { safeFileName } from '../../domain/downloads/safe-file-name';
import { uniqueFileName } from '../../domain/downloads/unique-file-name';
import { confirmRiskyDownload } from './download-warning-dialog';
import { captureNameOf } from './page-capture';

export type DownloadTrackerOptions = {
  list: DownloadList;
  /** Lido a cada download: a opção pode mudar nas configurações. */
  askWhereToSave: () => boolean;
  downloadsDirectory: () => string;
  /** A navegação de uma aba virou este download: a aba volta para onde estava. */
  onDownloadFromPage: (contentsId: number) => void;
  /** Pergunta se continua o download disfarçado (FEAT-105); o diálogo do sistema, se faltar. */
  confirmRisky?: (
    warning: DownloadWarning,
    fileName: string,
    contents: WebContents | null,
  ) => Promise<boolean>;
};

/**
 * Liga os downloads de uma sessão à lista do Glove (RF-DAT-03).
 * - Perguntando onde salvar: o Electron mostra o "salvar como", já na pasta de downloads.
 * - Sem perguntar: o arquivo vai para a pasta de downloads, com um número se o nome existir.
 */
export function trackDownloads(target: Session, options: DownloadTrackerOptions): void {
  /** Caminhos já dados a downloads em andamento: dois arquivos iguais ao mesmo tempo não colidem. */
  const reserved = new Set<string>();

  target.on('will-download', (_event, item, pageContents) => {
    // Baixar de novo (FEAT-155) usa `session.downloadURL`, que não vem de nenhuma aba: o
    // Electron passa a aba nula, embora o tipo diga que ela sempre existe.
    const contents = pageContents as WebContents | null;
    if (contents) options.onDownloadFromPage(contents.id);
    // A captura da página (FEAT-110) chega com o nome que o Glove deu a ela.
    const fileName = captureNameOf(item.getURL()) ?? item.getFilename();
    const warning = downloadWarningOf(fileName, item.getURL());
    const directory = options.downloadsDirectory();
    // O nome nunca leva pasta: o arquivo fica na pasta de downloads (FEAT-067).
    const suggested = safeFileName(fileName);
    let savePath: string | null = null;
    if (options.askWhereToSave()) {
      item.setSaveDialogOptions({ defaultPath: join(directory, suggested) });
    } else {
      const name = uniqueFileName(suggested, (candidate) => {
        const path = join(directory, candidate);
        return reserved.has(path) || existsSync(path);
      });
      // Sem nome livre, o Electron cai no "salvar como".
      if (name !== null) {
        savePath = join(directory, name);
        reserved.add(savePath);
        item.setSavePath(savePath);
      }
    }

    const { list } = options;
    const id = list.add(handleFor(item, target), suggested, item.getTotalBytes());
    if (warning !== null) {
      holdForConfirmation(item, { warning, fileName: suggested, contents }, options.confirmRisky);
    }
    item.on('updated', (_updated, state) => {
      const chosen = item.getSavePath();
      list.progress(id, {
        ...(chosen && { fileName: basename(chosen) }),
        receivedBytes: item.getReceivedBytes(),
        totalBytes: item.getTotalBytes(),
        paused: item.isPaused(),
        interrupted: state === 'interrupted',
      });
    });
    item.once('done', (_done, state) => {
      if (savePath !== null) reserved.delete(savePath);
      // Cancelou o "salvar como": nada foi baixado, nada entra na lista.
      if (state === 'cancelled' && !item.getSavePath()) {
        list.remove(id);
        return;
      }
      list.finish(id, state, item.getReceivedBytes());
    });
  });
}

/**
 * O download disfarçado espera o usuário (FEAT-105): fica pausado até a resposta e é cancelado
 * se ele não confirmar. Na dúvida (o diálogo falhou), cancela.
 */
function holdForConfirmation(
  item: DownloadItem,
  {
    warning,
    fileName,
    contents,
  }: { warning: DownloadWarning; fileName: string; contents: WebContents | null },
  confirmRisky = confirmRiskyDownload,
): void {
  item.pause();
  confirmRisky(warning, fileName, contents)
    .catch(() => false)
    .then((confirmed) => {
      if (confirmed) item.resume();
      else item.cancel();
    })
    .catch(() => undefined);
}

/** Só endereços da rede voltam a ser baixados: `blob:` e `data:` já não existem depois. */
const RETRYABLE_URL = /^https?:\/\//i;

function handleFor(item: DownloadItem, target: Session) {
  const url = item.getURL();
  return {
    pause: () => {
      item.pause();
    },
    resume: () => {
      item.resume();
    },
    cancel: () => {
      item.cancel();
    },
    canResume: () => item.canResume(),
    // Mostrar, nunca abrir: abrir um executável baixado seria executá-lo.
    showInFolder: () => {
      shell.showItemInFolder(item.getSavePath());
    },
    canRetry: () => RETRYABLE_URL.test(url),
    // Pela sessão, não pela aba: a aba de origem pode ter fechado ou estar em outro site.
    retry: () => {
      target.downloadURL(url);
    },
  };
}
