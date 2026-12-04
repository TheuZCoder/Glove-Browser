import { webFrame } from 'electron';
import { cpuCodecsFromArgs } from '../../contracts/video-codecs';

/**
 * Roda no mundo da página, antes dos scripts dela: os tipos de vídeo das famílias do processador
 * passam a "não tocar", e o site escolhe outro formato. Precisa ser uma função sem nada de fora,
 * porque vai como texto.
 */
function hideCodecs(families: readonly string[]): void {
  const hides = (type: unknown): boolean => {
    if (typeof type !== 'string') return false;
    const codecs = /codecs\s*=\s*"?([^";]*)/i.exec(type)?.[1] ?? '';
    return codecs.split(',').some((entry) => {
      const codec = entry.trim().toLowerCase();
      return families.some(
        (family) => codec.startsWith(family) || (family === 'vp09' && codec === 'vp9'),
      );
    });
  };
  type Method = (this: unknown, ...args: unknown[]) => unknown;
  const wrap = (owner: object | undefined, name: string, answer: (arg: unknown) => unknown) => {
    const target = owner as Record<string, unknown> | undefined;
    const original = target?.[name];
    if (!target || typeof original !== 'function') return;
    target[name] = function (this: unknown, ...args: unknown[]) {
      return answer(args[0]) ?? (original as Method).apply(this, args);
    };
  };
  const contentTypeOf = (config: unknown) =>
    (config as { video?: { contentType?: unknown } } | undefined)?.video?.contentType;
  const scope = window as unknown as Record<string, object | undefined>;
  for (const source of [scope.MediaSource, scope.ManagedMediaSource]) {
    wrap(source, 'isTypeSupported', (type) => (hides(type) ? false : undefined));
  }
  wrap(HTMLMediaElement.prototype, 'canPlayType', (type) => (hides(type) ? '' : undefined));
  wrap(
    (scope.MediaCapabilities as { prototype?: object } | undefined)?.prototype,
    'decodingInfo',
    (config) =>
      hides(contentTypeOf(config))
        ? Promise.resolve({ supported: false, smooth: false, powerEfficient: false })
        : undefined,
  );
}

/** Vídeo pelo decodificador da placa (FEAT-122); nada a fazer sem famílias na linha de comando. */
export function hideCpuCodecs(): void {
  const families = cpuCodecsFromArgs(process.argv);
  if (families.length === 0) return;
  webFrame
    .executeJavaScript(`(${hideCodecs.toString()})(${JSON.stringify(families)})`)
    .catch(() => undefined);
}
