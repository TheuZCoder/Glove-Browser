import { CODEC_FAMILIES, type CodecFamily } from '../../contracts/video-codecs';
import { cpuCodecArguments, cpuCodecs } from '../domain/media/video-codecs';
import type { ResourceProfile } from '../domain/resources/tab-suspension';
import { probeVideoCodecsOnce } from '../infrastructure/electron/video-codecs';
import { setTabArguments } from '../infrastructure/electron/web-preferences';
import { testCpuCodecs } from './test-switches';

/**
 * Vídeo pelo decodificador da placa (FEAT-122): fora do perfil Desempenho, as abas novas
 * recebem as famílias que este computador decodifica no processador, e o site escolhe outra.
 */
export function watchVideoCodecs(profile: () => ResourceProfile): void {
  const forced = testCpuCodecs();
  let families: CodecFamily[] =
    forced === null ? [] : CODEC_FAMILIES.filter((family) => forced.split(',').includes(family));
  if (forced === null) {
    probeVideoCodecsOnce((reports) => {
      families = cpuCodecs(reports);
    });
  }
  setTabArguments(() => (profile() === 'performance' ? [] : cpuCodecArguments(families)));
}
