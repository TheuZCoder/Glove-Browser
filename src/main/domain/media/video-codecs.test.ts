import { describe, expect, it } from 'vitest';
import { cpuCodecsFromArgs } from '../../../contracts/video-codecs';
import { cpuCodecArguments, cpuCodecs } from './video-codecs';

describe('vídeo pela placa (FEAT-122)', () => {
  it('esconde as famílias do processador quando outra vai para a placa', () => {
    expect(
      cpuCodecs([
        { family: 'av01', powerEfficient: false },
        { family: 'vp09', powerEfficient: true },
        { family: 'avc1', powerEfficient: true },
      ]),
    ).toEqual(['av01']);
  });

  it('sem nada na placa, nada muda', () => {
    expect(
      cpuCodecs([
        { family: 'av01', powerEfficient: false },
        { family: 'avc1', powerEfficient: false },
      ]),
    ).toEqual([]);
    expect(cpuCodecs([])).toEqual([]);
  });

  it('vai e volta pela linha de comando, sem aceitar o que não conhece', () => {
    const args = cpuCodecArguments(['av01', 'vp09']);
    expect(args).toEqual(['--glove-cpu-codecs=av01,vp09']);
    expect(cpuCodecsFromArgs(['electron', ...args])).toEqual(['av01', 'vp09']);
    expect(cpuCodecsFromArgs(['--glove-cpu-codecs=av01,h265,x'])).toEqual(['av01']);
    expect(cpuCodecsFromArgs([])).toEqual([]);
    expect(cpuCodecArguments([])).toEqual([]);
  });
});
