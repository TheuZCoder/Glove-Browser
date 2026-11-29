import { withoutDirectionControls } from './disguised-download';

/** Nome usado quando o sugerido não sobra nada que sirva. */
export const FALLBACK_FILE_NAME = 'download';

/**
 * Só o nome do arquivo, sem pasta nenhuma (FEAT-067). O Chromium já limpa o nome sugerido pelo
 * site (`Content-Disposition`), mas o Glove junta esse nome à pasta de downloads e não deve
 * depender disso: `../../.bashrc` ou `C:\x\y.bat` virariam um arquivo fora da pasta. Vale a
 * última parte depois de `/` ou `\`, sem caracteres de controle nem os que invertem a direção do
 * texto (FEAT-105); `.` e `..` não são nomes.
 */
export function safeFileName(suggested: string): string {
  const last = suggested.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex -- é exatamente o que sai do nome.
  const name = withoutDirectionControls(last.replace(/[\u0000-\u001f\u007f]/g, '')).trim();
  return name === '' || name === '.' || name === '..' ? FALLBACK_FILE_NAME : name;
}
