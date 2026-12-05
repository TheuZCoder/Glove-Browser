import type { Logger } from './ports';

/** Quanto o painel que cobre a página espera pela foto dela (BUG-001). */
export const SNAPSHOT_TIMEOUT_MS = 1500;

/**
 * Espera `work` por até `ms`. Se demorar mais ou falhar, devolve `null` e avisa por `onMiss`.
 *
 * Feito para a foto da página ao abrir um painel que a cobre (BUG-001): o `capturePage` do
 * Electron pode não responder enquanto a página ainda não desenhou nenhum quadro (visto na CI
 * do Windows). Sem limite, a página ficava na frente do painel até a foto chegar.
 */
export async function settleWithin<T>(
  work: Promise<T>,
  ms: number,
  onMiss: (reason: unknown) => void,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      onMiss(new Error(`sem resposta em ${String(ms)} ms`));
      resolve(null);
    }, ms);
  });
  const settled = work.catch((error: unknown) => {
    onMiss(error);
    return null;
  });
  try {
    return await Promise.race([settled, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** A foto da página para o painel que a cobre; sem ela (lenta ou com erro), o painel abre igual. */
export function snapshotForCover(capture: Promise<string>, logger: Logger): Promise<string | null> {
  return settleWithin(capture, SNAPSHOT_TIMEOUT_MS, (reason) => {
    logger.warn('Glove: foto da página não saiu; o painel abre sem ela.', reason);
  });
}
