/** O pedaço do `document` que o agendamento usa; nos testes, um documento de mentira. */
export type VisibilitySource = {
  readonly hidden: boolean;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
};

/**
 * Roda `run` agora e a cada `intervalMs`, mas só com a interface visível (FEAT-129). Com a
 * janela minimizada, escondida ou a tela bloqueada, o temporizador é desarmado: ninguém está
 * olhando os números, e cada leitura acorda a interface e o processo principal. Ao voltar,
 * lê na hora e rearma. Devolve a função que para tudo.
 */
export function pollWhileVisible(
  run: () => void,
  intervalMs: number,
  source: VisibilitySource = document,
): () => void {
  let timer: ReturnType<typeof setInterval> | null = null;
  const arm = () => {
    run();
    timer = setInterval(run, intervalMs);
  };
  const disarm = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };
  const onVisibilityChange = () => {
    if (source.hidden) disarm();
    else if (timer === null) arm();
  };
  if (!source.hidden) arm();
  source.addEventListener('visibilitychange', onVisibilityChange);
  return () => {
    source.removeEventListener('visibilitychange', onVisibilityChange);
    disarm();
  };
}
