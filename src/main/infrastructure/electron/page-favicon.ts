import { nativeImage, type Session } from 'electron';
import {
  isEmbeddedFavicon,
  MAX_FAVICON_DOWNLOAD_BYTES,
  MAX_RAW_FAVICON_BYTES,
} from '../../domain/favicon/favicon';

/** Lado do ícone guardado: a aba desenha 14 px, e 32 cobre telas com escala 2x. */
const FAVICON_SIZE = 32;
const FETCH_TIMEOUT_MS = 5_000;
/** Ícones lembrados por sessão: navegar no mesmo site não pede o ícone de novo. */
const CACHE_SIZE = 64;

/**
 * Um cache por sessão: a janela privada não vê (nem deixa rastro em) o da normal. Some com a
 * sessão.
 */
const caches = new WeakMap<Session, Map<string, string | null>>();

function cacheOf(session: Session): Map<string, string | null> {
  let cache = caches.get(session);
  if (!cache) {
    cache = new Map();
    caches.set(session, cache);
  }
  return cache;
}

function remember(cache: Map<string, string | null>, url: string, icon: string | null): void {
  cache.delete(url);
  cache.set(url, icon);
  if (cache.size > CACHE_SIZE) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

/**
 * Reduz o ícone a 32 px em PNG, para a foto da aba seguir leve. SVG (e ICO fora do Windows) o
 * Electron não lê: vai como veio, se for pequeno.
 */
export function faviconDataUrl(bytes: Buffer, type: string): string | null {
  const image = nativeImage.createFromBuffer(bytes);
  if (!image.isEmpty()) {
    return image.resize({ width: FAVICON_SIZE, height: FAVICON_SIZE, quality: 'good' }).toDataURL();
  }
  if (bytes.length > MAX_RAW_FAVICON_BYTES) return null;
  return `data:${type};base64,${bytes.toString('base64')}`;
}

async function download(session: Session, url: string): Promise<string | null> {
  const response = await session.fetch(url, {
    credentials: 'omit',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  const type = (response.headers.get('content-type') ?? '').split(';')[0]?.trim() ?? '';
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (!response.ok || !type.startsWith('image/') || declared > MAX_FAVICON_DOWNLOAD_BYTES) {
    return null;
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_FAVICON_DOWNLOAD_BYTES) return null;
  return faviconDataUrl(bytes, type);
}

/**
 * Baixa o ícone escolhido (FEAT-089) pela sessão da aba: passa pelo proxy, pelo DNS e pelo
 * bloqueador dela, e vai sem cookies. `null` se não deu: a aba fica com o globo.
 */
export async function loadFavicon(session: Session, url: string): Promise<string | null> {
  if (isEmbeddedFavicon(url)) return url;
  const cache = cacheOf(session);
  const known = cache.get(url);
  if (known !== undefined) return known;
  const icon = await download(session, url).catch(() => null);
  remember(cache, url, icon);
  return icon;
}
