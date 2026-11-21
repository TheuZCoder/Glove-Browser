import { MAX_ADDRESS_LENGTH } from '../../contracts/limits';

/** O histórico guarda só os últimos 90 dias; o resto é apagado ao abrir o navegador (FEAT-019). */
export const HISTORY_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
/** Títulos maiores são cortados: nenhum site precisa de mais que isto para ser reconhecido. */
export const MAX_HISTORY_TITLE_LENGTH = 500;

/**
 * Endereço como entra no histórico, ou `null` se não deve entrar. Só páginas HTTP(S); usuário
 * e senha embutidos no endereço (`https://eu:senha@site`) nunca são gravados.
 */
export function historyUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return null;
  url.username = '';
  url.password = '';
  const clean = url.href;
  return clean.length <= MAX_ADDRESS_LENGTH ? clean : null;
}

export function historyTitle(title: string): string {
  return title.trim().slice(0, MAX_HISTORY_TITLE_LENGTH);
}
