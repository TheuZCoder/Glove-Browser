import { afterEach, describe, expect, it, vi } from 'vitest';
import { fingerprintProbe } from './fingerprint-probe';

const UNMASKED_RENDERER_WEBGL = 0x9246;
const SCRIPT = 'https://fp.test/fp.js';

/** Erro cuja pilha aponta para um script de página, como no navegador. */
class PageError extends Error {
  static override stackTraceLimit = 10;
  override stack = `Error\n    at read (${SCRIPT}:1:20)`;
}

class FakeWebgl {
  getParameter(parameter: number): string {
    return `valor ${String(parameter)}`;
  }
}

class FakeCanvas {
  getContext(kind: string): object | null {
    return kind === 'webgl' ? new FakeWebgl() : null;
  }
}

/** Interface WebGL que conta quantas vezes alguém leu o protótipo dela. */
function countedInterface() {
  const counter = { reads: 0 };
  // Para a sonda, só o `prototype` da interface importa.
  const ctor = {
    get prototype() {
      counter.reads += 1;
      return FakeWebgl.prototype;
    },
  };
  return { ctor, counter };
}

function installProbe() {
  const webgl = countedInterface();
  const webgl2 = countedInterface();
  vi.stubGlobal('HTMLCanvasElement', FakeCanvas);
  vi.stubGlobal('OffscreenCanvas', undefined);
  vi.stubGlobal('WebGLRenderingContext', webgl.ctor);
  vi.stubGlobal('WebGL2RenderingContext', webgl2.ctor);
  const report = vi.fn();
  // A sonda guarda o `Error` da hora em que é instalada.
  vi.stubGlobal('Error', PageError);
  fingerprintProbe(report);
  vi.stubGlobal('Error', globalThis.Error);
  return { report, prototypeReads: () => webgl.counter.reads + webgl2.counter.reads };
}

const originalGetContext = FakeCanvas.prototype.getContext;
const originalGetParameter = FakeWebgl.prototype.getParameter;

afterEach(() => {
  vi.unstubAllGlobals();
  FakeCanvas.prototype.getContext = originalGetContext;
  FakeWebgl.prototype.getParameter = originalGetParameter;
});

describe('fingerprintProbe: WebGL sob demanda (FEAT-082)', () => {
  it('CA-01: não lê o protótipo do WebGL enquanto a página não cria um contexto', () => {
    const { prototypeReads } = installProbe();

    expect(prototypeReads()).toBe(0);
    expect(new FakeCanvas().getContext('2d')).toBeNull();
    expect(prototypeReads()).toBe(0);
  });

  it('CA-02: avisa quem lê o nome da placa de vídeo, sem mudar o resultado', () => {
    const { report } = installProbe();
    const gl = new FakeCanvas().getContext('webgl') as FakeWebgl;

    expect(gl.getParameter(0x1f00)).toBe(`valor ${String(0x1f00)}`);
    expect(report).not.toHaveBeenCalled();
    expect(gl.getParameter(UNMASKED_RENDERER_WEBGL)).toBe(
      `valor ${String(UNMASKED_RENDERER_WEBGL)}`,
    );
    expect(report).toHaveBeenCalledWith(SCRIPT, 'webgl');
  });

  it('CA-02: troca o protótipo uma vez só, mesmo com vários contextos', () => {
    installProbe();
    new FakeCanvas().getContext('webgl');
    const wrapped = FakeWebgl.prototype.getParameter;
    new FakeCanvas().getContext('webgl');

    expect(FakeWebgl.prototype.getParameter).toBe(wrapped);
    expect(wrapped).not.toBe(originalGetParameter);
  });
});
