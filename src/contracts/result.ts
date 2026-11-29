/** Códigos de erro que atravessam o IPC. A UI traduz o código; `message` serve para diagnóstico. */
export type GloveErrorCode =
  | 'UNAUTHORIZED_SENDER'
  | 'INVALID_INPUT'
  | 'INVALID_ADDRESS'
  | 'TAB_LIMIT_REACHED'
  | 'PREFERENCES_WRITE_FAILED'
  /** O modo leitura não achou artigo na página (FEAT-086). */
  | 'NO_ARTICLE'
  /** A senha não abre o backup, ou o arquivo foi mexido (FEAT-111). */
  | 'WRONG_PASSWORD'
  | 'INTERNAL';

export type GloveError = {
  code: GloveErrorCode;
  message: string;
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: GloveError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(code: GloveErrorCode, message: string): Result<T> {
  return { ok: false, error: { code, message } };
}
