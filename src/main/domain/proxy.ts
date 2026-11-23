import {
  MAX_PROXY_HOST_LENGTH,
  NO_PROXY,
  PROXY_KINDS,
  type ProxyKind,
  type ProxyServer,
  type ProxySettings,
} from '../../contracts/proxy';

const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const HOSTNAME = new RegExp(`^${LABEL}(?:\\.${LABEL})*$`);
const IPV6 = /^[0-9a-f:.]+$/;

/** Motivo de recusa, para a UI explicar; `null` quando o servidor serve. */
export type ProxyProblem = 'host' | 'port';

/**
 * Normaliza o endereço digitado: nome ou IPv4 em minúsculas, IPv6 entre colchetes. Recusa
 * esquema, caminho, usuário (`@`), espaço e porta embutida: a porta vem em campo próprio.
 */
export function normalizeProxyHost(host: string): string | null {
  const value = host.trim().toLowerCase();
  if (value.length === 0 || value.length > MAX_PROXY_HOST_LENGTH) return null;
  const bare = value.startsWith('[') && value.endsWith(']') ? value.slice(1, -1) : value;
  if (bare.includes(':')) return IPV6.test(bare) ? `[${bare}]` : null;
  return HOSTNAME.test(bare) && bare === value ? value : null;
}

export function isProxyPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function isProxyKind(value: unknown): value is ProxyKind {
  return typeof value === 'string' && (PROXY_KINDS as readonly string[]).includes(value);
}

/** O servidor pronto para guardar, ou o motivo da recusa. */
export function checkProxyServer(
  server: ProxyServer,
): { ok: true; server: ProxyServer } | { ok: false; problem: ProxyProblem } {
  const host = normalizeProxyHost(server.host);
  if (host === null) return { ok: false, problem: 'host' };
  if (!isProxyPort(server.port)) return { ok: false, problem: 'port' };
  return { ok: true, server: { kind: server.kind, host, port: server.port } };
}

/** Regra no formato do Chromium. Em SOCKS5 e HTTP o nome do site vai para o proxy resolver. */
export function proxyRulesOf({ kind, host, port }: ProxyServer): string {
  return `${kind}://${host}:${String(port)}`;
}

/** A regra que a sessão do escopo deve usar; `null` quando ela segue o proxy do sistema. */
export function proxyRulesFor(settings: ProxySettings, scope: 'normal' | 'private'): string | null {
  if (settings.server === null) return null;
  const enabled = scope === 'private' ? settings.privateWindows : settings.normalWindows;
  return enabled ? proxyRulesOf(settings.server) : null;
}

/** Lê o que veio do disco; qualquer coisa estranha vira "sem proxy". */
export function normalizeProxySettings(raw: unknown): ProxySettings {
  if (typeof raw !== 'object' || raw === null) return NO_PROXY;
  const { server, normalWindows, privateWindows } = raw as Record<string, unknown>;
  if (typeof normalWindows !== 'boolean' || typeof privateWindows !== 'boolean') return NO_PROXY;
  if (server === null) return { server: null, normalWindows, privateWindows };
  if (typeof server !== 'object') return NO_PROXY;
  const { kind, host, port } = server as Record<string, unknown>;
  if (!isProxyKind(kind) || typeof host !== 'string' || typeof port !== 'number') return NO_PROXY;
  const checked = checkProxyServer({ kind, host, port });
  return checked.ok ? { server: checked.server, normalWindows, privateWindows } : NO_PROXY;
}
