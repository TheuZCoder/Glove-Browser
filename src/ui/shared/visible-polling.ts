/** O pedaço do `document` que a leitura periódica usa; nos testes, um documento de mentira. */
export type VisibilitySource = Pick<
  Document,
  'visibilityState' | 'addEventListener' | 'removeEventListener'
>;

/**
 * Chama `run` agora e de novo a cada `intervalMs`, só enquanto a janela está visível (FEAT-128).
 * Minimizada, escondida ou com a tela bloqueada, o temporizador fica desarmado: ninguém vê os
 * números, e cada leitura acorda o processo principal. Ao voltar, lê na hora e rearma.
 * Devolve a função que para tudo.
 */
export function pollWhileVisible(
  run: () => void,
  intervalMs: number,
  source: VisibilitySource = document,
): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const disarm = () => {
    clearInterval(timer);
    timer = undefined;
  };
  const arm = () => {
    if (timer !== undefined) return;
    run();
    timer = setInterval(run, intervalMs);
  };
  const follow = () => {
    if (source.visibilityState === 'hidden') disarm();
    else arm();
  };
  follow();
  source.addEventListener('visibilitychange', follow);
  return () => {
    source.removeEventListener('visibilitychange', follow);
    disarm();
  };
}
