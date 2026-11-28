import type { FingerprintTechnique } from '../../contracts/fingerprinting';

/**
 * Sonda do detector de fingerprinting (FEAT-057). Roda no mundo da página, antes dos scripts
 * dela, por `contextBridge.executeInMainWorld`, que a serializa: **tudo precisa estar dentro da
 * função**, sem nada do módulo. Ela só observa. Para cada técnica típica de fingerprinting, conta
 * uma vez por script quem chamou (o endereço do script no topo da pilha) e segue com a chamada
 * original, sem mudar o resultado. As trocas usam `Proxy`, que o V8 mostra como código nativo.
 */
export function fingerprintProbe(
  report: (scriptUrl: string, technique: FingerprintTechnique) => void,
): void {
  const ErrorCtor = Error;
  const ProxyCtor = Proxy;
  const { apply, construct } = Reflect;
  const reported = new Set<string>();
  const SCRIPT_URL = /(https?:\/\/[^\s()]+?):\d+:\d+/;
  const texted = new WeakSet();
  const fontsByContext = new WeakMap<object, Set<string>>();
  const scope = globalThis as unknown as Record<string, { prototype?: object } | undefined>;
  const proto = (name: string) => scope[name]?.prototype;

  const signal = (technique: FingerprintTechnique) => {
    const limit = ErrorCtor.stackTraceLimit;
    ErrorCtor.stackTraceLimit = 15;
    const url = SCRIPT_URL.exec(new ErrorCtor().stack ?? '')?.[1];
    ErrorCtor.stackTraceLimit = limit;
    if (url === undefined) return;
    const key = `${technique} ${url}`;
    if (reported.has(key)) return;
    reported.add(key);
    report(url.slice(0, 2048), technique);
  };

  const watch = (
    owner: object | undefined,
    name: string,
    observe: (self: unknown, args: unknown[]) => void,
  ) => {
    const target = owner as Record<string, unknown> | undefined;
    const original = target?.[name];
    if (!target || typeof original !== 'function') return;
    target[name] = new ProxyCtor(original, {
      apply(fn, self: unknown, args: unknown[]) {
        try {
          observe(self, args);
        } catch {
          // A sonda nunca quebra a página.
        }
        return apply(fn as (...values: unknown[]) => unknown, self, args);
      },
    });
  };

  const canvasOf = (context: unknown) => (context as { canvas?: object } | null)?.canvas;
  const context2d = proto('CanvasRenderingContext2D');
  for (const name of ['fillText', 'strokeText']) {
    watch(context2d, name, (self) => {
      const canvas = canvasOf(self);
      if (canvas) texted.add(canvas);
    });
  }
  // Ler os pixels de um canvas com texto desenhado é a assinatura do fingerprinting de canvas.
  watch(context2d, 'getImageData', (self) => {
    const canvas = canvasOf(self);
    if (canvas && texted.has(canvas)) signal('canvas');
  });
  for (const name of ['toDataURL', 'toBlob']) {
    watch(proto('HTMLCanvasElement'), name, (self) => {
      if (texted.has(self as object)) signal('canvas');
    });
  }
  watch(context2d, 'measureText', (self) => {
    const fonts = fontsByContext.get(self as object) ?? new Set();
    fontsByContext.set(self as object, fonts);
    fonts.add((self as { font: string }).font);
    // 20 fontes diferentes medidas no mesmo canvas: varredura de fontes instaladas.
    if (fonts.size === 20) signal('fonts');
  });
  // Nome da placa de vídeo: UNMASKED_VENDOR_WEBGL e UNMASKED_RENDERER_WEBGL.
  for (const gl of ['WebGLRenderingContext', 'WebGL2RenderingContext']) {
    watch(proto(gl), 'getParameter', (_self, args) => {
      if (args[0] === 0x9245 || args[0] === 0x9246) signal('webgl');
    });
  }
  // Áudio renderizado fora do alto-falante só para medir o resultado.
  for (const name of ['OfflineAudioContext', 'webkitOfflineAudioContext']) {
    const original = scope[name];
    if (typeof original !== 'function') continue;
    scope[name] = new ProxyCtor(original, {
      construct(ctor, args: unknown[], newTarget: unknown) {
        signal('audio');
        return construct(ctor as new (...values: unknown[]) => object, args, newTarget as never);
      },
    });
  }
}
