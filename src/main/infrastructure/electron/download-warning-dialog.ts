import { BrowserWindow, dialog, type WebContents } from 'electron';
import type { DownloadWarning } from '../../domain/downloads/disguised-download';

/** Por que o arquivo parece perigoso, em palavras do usuário (FEAT-105). */
const REASONS: Record<DownloadWarning, string> = {
  'double-extension':
    'O nome imita um documento, mas o arquivo é um programa: abrir pode instalar ou rodar algo no computador.',
  'hidden-direction':
    'O nome tem um caractere invisível que inverte o texto e esconde a extensão real.',
  'insecure-program':
    'É um programa vindo sem cadeado (HTTP): alguém no caminho pode ter trocado o arquivo.',
};

/**
 * Pergunta antes de continuar o download que parece disfarçado (FEAT-105). O nome real aparece
 * inteiro; "Cancelar" é o padrão, também no Esc.
 */
export async function confirmRiskyDownload(
  warning: DownloadWarning,
  fileName: string,
  /** Nula quando o download não veio de uma aba (baixar de novo, FEAT-155). */
  contents: WebContents | null,
): Promise<boolean> {
  const options = {
    type: 'warning' as const,
    buttons: ['Cancelar', 'Salvar mesmo assim'],
    defaultId: 0,
    cancelId: 0,
    message: 'Este download pode ser um golpe',
    detail: `${REASONS[warning]}\n\nNome real do arquivo: ${fileName}`,
  };
  // A aba é uma vista dentro da janela do Glove; a janela dona dela segura o diálogo.
  const window = contents ? BrowserWindow.fromWebContents(contents) : null;
  const { response } = await (window && !window.isDestroyed()
    ? dialog.showMessageBox(window, options)
    : dialog.showMessageBox(options));
  return response === 1;
}
