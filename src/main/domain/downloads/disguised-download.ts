/**
 * Aviso de download disfarçado (FEAT-105): regras puras sobre o nome e a origem do arquivo.
 * O aviso não bloqueia: o usuário vê o nome real e escolhe.
 */

/** Por que o download pede confirmação; `null` quando não pede. */
export type DownloadWarning = 'double-extension' | 'hidden-direction' | 'insecure-program';

/** Extensões que rodam alguma coisa ao abrir (Windows, Linux e macOS). */
const PROGRAM_EXTENSIONS: ReadonlySet<string> = new Set([
  'exe',
  'msi',
  'msix',
  'appx',
  'bat',
  'cmd',
  'com',
  'scr',
  'pif',
  'cpl',
  'ps1',
  'psm1',
  'vbs',
  'vbe',
  'js',
  'jse',
  'wsf',
  'wsh',
  'hta',
  'lnk',
  'jar',
  'reg',
  'appimage',
  'sh',
  'run',
  'bin',
  'deb',
  'rpm',
  'dmg',
  'pkg',
  'app',
  'command',
]);

/** Extensões de documento e mídia que um golpe põe antes da de programa. */
const DOCUMENT_EXTENSIONS: ReadonlySet<string> = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'odt',
  'ods',
  'txt',
  'rtf',
  'csv',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
  'mp3',
  'mp4',
  'mov',
  'avi',
  'mkv',
  'wav',
  'zip',
  'rar',
  '7z',
  'html',
  'htm',
  'xml',
  'json',
]);

/**
 * Caracteres que invertem ou isolam a direção do texto (U+202A..U+202E, U+2066..U+2069, U+200E,
 * U+200F, U+061C): `fatura‮fdp.exe` aparece como `fatura` + `exe.pdf`.
 */
const DIRECTION_CONTROLS = /[؜‎‏‪-‮⁦-⁩]/gu;

/** O nome sem os caracteres de direção: é com ele que o arquivo é salvo. */
export function withoutDirectionControls(fileName: string): string {
  return fileName.replace(DIRECTION_CONTROLS, '');
}

/** As extensões do nome, em minúsculas, da primeira à última (`a.pdf.exe` → `pdf`, `exe`). */
function extensionsOf(fileName: string): string[] {
  const parts = fileName.toLowerCase().split('.');
  return parts.slice(1).map((part) => part.trim());
}

/** A última extensão do nome é de programa. */
export function isProgram(fileName: string): boolean {
  const last = extensionsOf(fileName).at(-1);
  return last !== undefined && PROGRAM_EXTENSIONS.has(last);
}

/**
 * O aviso que o download merece, pelo nome sugerido (antes de qualquer limpeza) e pelo endereço
 * de onde vem. A ordem é a do risco: o nome que engana a vista primeiro.
 */
export function downloadWarningOf(suggestedName: string, url: string): DownloadWarning | null {
  if (new RegExp(DIRECTION_CONTROLS.source, 'u').test(suggestedName)) return 'hidden-direction';
  const name = withoutDirectionControls(suggestedName);
  if (!isProgram(name)) return null;
  const extensions = extensionsOf(name);
  const beforeLast = extensions.at(-2);
  if (beforeLast !== undefined && DOCUMENT_EXTENSIONS.has(beforeLast)) return 'double-extension';
  if (/^http:\/\//i.test(url)) return 'insecure-program';
  return null;
}
