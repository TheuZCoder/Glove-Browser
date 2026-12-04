import { CPU_CODECS_SWITCH, type CodecFamily } from '../../../contracts/video-codecs';

/** Um vídeo 1080p de cada família, como o YouTube pergunta (FEAT-122). */
export const CODEC_PROBES: Readonly<Record<CodecFamily, string>> = {
  av01: 'video/mp4; codecs="av01.0.08M.08"',
  vp09: 'video/webm; codecs="vp09.00.40.08"',
  avc1: 'video/mp4; codecs="avc1.640028"',
};

export type CodecReport = { family: CodecFamily; powerEfficient: boolean };

/**
 * As famílias que vão para o processador, quando outra vai para a placa. Sem nenhuma na placa
 * (sem aceleração, máquina virtual), nada muda: o site escolheria pior sem ganhar nada.
 */
export function cpuCodecs(reports: readonly CodecReport[]): CodecFamily[] {
  if (!reports.some(({ powerEfficient }) => powerEfficient)) return [];
  return reports.filter(({ powerEfficient }) => !powerEfficient).map(({ family }) => family);
}

/** Os argumentos do processo das abas. */
export function cpuCodecArguments(families: readonly CodecFamily[]): string[] {
  return families.length === 0 ? [] : [`--${CPU_CODECS_SWITCH}=${families.join(',')}`];
}
