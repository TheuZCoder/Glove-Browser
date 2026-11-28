import { describe, expect, it, vi } from 'vitest';
import { FingerprintDetector } from './fingerprint-detector';

const PAGE = 'https://jornal.test/noticia';
const SCRIPT = 'https://cdn.fp.test/fp.js';

function setup() {
  const learned: string[] = [];
  const deps = {
    learned: () => learned,
    learn: vi.fn((site: string) => {
      learned.push(site);
      return Promise.resolve();
    }),
    protects: vi.fn(() => true),
    remembers: vi.fn(() => true),
    onDetected: vi.fn(),
  };
  return { detector: new FingerprintDetector(deps), deps };
}

describe('FingerprintDetector (FEAT-057)', () => {
  it('CA-01: aprende o domínio de outro site que junta duas técnicas', async () => {
    const { detector, deps } = setup();
    await detector.signal(7, PAGE, SCRIPT, 'canvas');
    await detector.signal(7, PAGE, SCRIPT, 'canvas');
    expect(deps.learn).not.toHaveBeenCalled();
    await detector.signal(7, PAGE, SCRIPT, 'audio');
    expect(deps.onDetected).toHaveBeenCalledWith(7, 'fp.test');
    expect(deps.learn).toHaveBeenCalledWith('fp.test');
    await detector.signal(7, PAGE, SCRIPT, 'webgl');
    expect(deps.onDetected).toHaveBeenCalledOnce();
  });

  it('CA-03: o próprio site e uma técnica só não são aprendidos', async () => {
    const { detector, deps } = setup();
    await detector.signal(7, PAGE, 'https://static.jornal.test/app.js', 'canvas');
    await detector.signal(7, PAGE, 'https://static.jornal.test/app.js', 'webgl');
    await detector.signal(7, PAGE, 'https://graficos.test/chart.js', 'canvas');
    expect(deps.learn).not.toHaveBeenCalled();
  });

  it('as técnicas contam por página: outro site começa do zero', async () => {
    const { detector, deps } = setup();
    await detector.signal(7, PAGE, SCRIPT, 'canvas');
    await detector.signal(7, 'https://loja.test/', SCRIPT, 'audio');
    expect(deps.learn).not.toHaveBeenCalled();
    detector.forget(7);
    await detector.signal(7, 'https://loja.test/', SCRIPT, 'canvas');
    expect(deps.learn).not.toHaveBeenCalled();
  });

  it('CA-06: com a proteção desligada, não aprende nem avisa', async () => {
    const { detector, deps } = setup();
    deps.protects.mockReturnValue(false);
    await detector.signal(7, PAGE, SCRIPT, 'canvas');
    await detector.signal(7, PAGE, SCRIPT, 'fonts');
    expect(deps.learn).not.toHaveBeenCalled();
    expect(deps.onDetected).not.toHaveBeenCalled();
  });

  it('CA-05: na janela privada, avisa a aba mas não grava na lista', async () => {
    const { detector, deps } = setup();
    deps.remembers.mockReturnValue(false);
    await detector.signal(7, PAGE, SCRIPT, 'canvas');
    await detector.signal(7, PAGE, SCRIPT, 'fonts');
    expect(deps.onDetected).toHaveBeenCalledWith(7, 'fp.test');
    expect(deps.learn).not.toHaveBeenCalled();
  });

  it('já aprendido: avisa a aba sem gravar de novo', async () => {
    const { detector, deps } = setup();
    await deps.learn('fp.test');
    deps.learn.mockClear();
    await detector.signal(7, PAGE, SCRIPT, 'canvas');
    await detector.signal(7, PAGE, SCRIPT, 'webgl');
    expect(deps.onDetected).toHaveBeenCalledWith(7, 'fp.test');
    expect(deps.learn).not.toHaveBeenCalled();
  });
});
