/**
 * Completar o endereço enquanto se digita (FEAT-154, RF-NAV-46). Quem digita `git` e já visitou
 * o GitHub vê `github.com` na barra, com o resto selecionado: Enter abre o site, mais uma letra
 * continua digitando por cima e Backspace apaga só o completado.
 *
 * Só o domínio é completado, nunca o caminho: é o que a pessoa lembra e o que menos surpreende.
 */
import { readableHostOf } from './lookalike-host/readable-url';

const SCHEME = /^https?:\/\//i;
/** O esquema pela metade (`http`, `https:/`): ainda não dá para saber o domínio. */
const PARTIAL_SCHEME = /^https?:\/?$/i;
const WWW = /^www\./i;
/** Depois do esquema, o texto só pode ser o começo de um domínio (com porta, se tiver). */
const HOST_PREFIX = /^[\p{L}\p{N}.:-]+$/u;

/** O texto digitado pode ser o começo de um domínio, com ou sem `https://` e `www.`. */
function isHostPrefix(typed: string): boolean {
  if (typed !== typed.trim() || PARTIAL_SCHEME.test(typed)) return false;
  return HOST_PREFIX.test(typed.replace(SCHEME, ''));
}

/** Esquema (`https:`) e domínio legível (`münchen.de:8080`) de um endereço da web. */
function webOriginOf(url: string): { scheme: string; host: string } | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (!parsed.hostname) return null;
  // O domínio internacional aparece como a pessoa digita (FEAT-100 §5.1), não em Punycode.
  const hostname = readableHostOf(parsed.hostname) ?? parsed.hostname;
  const port = parsed.port ? `:${parsed.port}` : '';
  return { scheme: parsed.protocol, host: hostname + port };
}

/** As formas do domínio que a pessoa pode estar digitando, da mais curta à mais longa. */
function formsOf({ scheme, host }: { scheme: string; host: string }): string[] {
  const bare = host.replace(WWW, '');
  const forms = [bare, host, `${scheme}//${bare}`, `${scheme}//${host}`];
  return [...new Set(forms)];
}

/**
 * O domínio de `url` que completa `typed`, na forma que a pessoa começou a digitar (`git` →
 * `github.com`, `www.gi` → `www.github.com`, `https://gi` → `https://github.com`); `null` se o
 * texto não é o começo dele ou já é ele inteiro.
 */
export function completionFor(typed: string, url: string): string | null {
  if (!isHostPrefix(typed)) return null;
  const origin = webOriginOf(url);
  if (!origin) return null;
  const needle = typed.toLocaleLowerCase();
  const form = formsOf(origin).find((candidate) => {
    const lower = candidate.toLocaleLowerCase();
    return lower.length > needle.length && lower.startsWith(needle);
  });
  return form ?? null;
}
