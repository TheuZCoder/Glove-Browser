import type { FingerprintTechnique } from '../../contracts/fingerprinting';

/** Chamado depois do método original, com o resultado dele. */
type Observer = (self: unknown, args: unknown[], result: unknown) => void;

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
  const [ErrorCtor, ProxyCtor] = [Error, Proxy];
  const { apply, construct, getPrototypeOf } = Reflect;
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
    const key = `${technique} ${url}`;
    if (url === undefined || reported.has(key)) return;
    reported.add(key);
    report(url.slice(0, 2048), technique);
  };

  const watch = (owner: object | undefined, name: string, observe: Observer) => {
    const original = (owner as Record<string, unknown> | undefined)?.[name];
    if (!owner || typeof original !== 'function') return;
    (owner as Record<string, unknown>)[name] = new ProxyCtor(original, {
      apply(fn, self: unknown, args: unknown[]) {
        const result = apply(fn as (...values: unknown[]) => unknown, self, args);
        try {
          observe(self, args, result);
        } catch {
          // A sonda nunca quebra a página.
        }
        return result;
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
  // Nome da placa de vídeo: UNMASKED_VENDOR_WEBGL e UNMASKED_RENDERER_WEBGL. FEAT-082: o
  // protótipo do WebGL só é trocado quando a página cria o primeiro contexto. Lê-lo antes obriga
  // o Blink a montar as duas interfaces WebGL inteiras em toda página (~0,75 MB por aba).
  const webglWatched = new WeakSet();
  for (const canvas of ['HTMLCanvasElement', 'OffscreenCanvas']) {
    watch(proto(canvas), 'getContext', (_self, _args, context) => {
      const webgl = context ? getPrototypeOf(context) : null;
      if (!webgl || webglWatched.has(webgl) || !('getParameter' in webgl)) return;
      webglWatched.add(webgl);
      watch(webgl, 'getParameter', (_glSelf, args) => {
        if (args[0] === 0x9245 || args[0] === 0x9246) signal('webgl');
      });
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
