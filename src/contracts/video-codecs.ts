/**
 * Vídeo pelo decodificador da placa (FEAT-122). O principal passa às abas, na linha de comando
 * do processo, as famílias de vídeo que este computador decodifica no processador; o script das
 * abas faz a página achar que elas não tocam, e o site escolhe outra.
 */
export const CODEC_FAMILIES = ['av01', 'vp09', 'avc1'] as const;
export type CodecFamily = (typeof CODEC_FAMILIES)[number];

/** `--glove-cpu-codecs=av01,vp09` nos argumentos do processo das abas. */
export const CPU_CODECS_SWITCH = 'glove-cpu-codecs';

/** As famílias da linha de comando; o que não é família conhecida fica de fora. */
export function cpuCodecsFromArgs(argv: readonly string[]): CodecFamily[] {
  const prefix = `--${CPU_CODECS_SWITCH}=`;
  const value = argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? '';
  return CODEC_FAMILIES.filter((family) => value.split(',').includes(family));
}
