/**
 * Regras puras do teste de privacidade (FEAT-039, RF-PRV-01, ADR-0005): tirar do log de rede do
 * Chromium (`--log-net-log`) e do log do processo principal os hosts que o Glove tentou contatar,
 * e apontar os que estão fora da lista fechada do ADR-0005.
 */

/** Um contato de rede: o host e como ele apareceu (para a mensagem de erro dizer o que houve). */
export type NetworkContact = { host: string; evidence: string };

/** O formato do arquivo de `--log-net-log`, só com o que o teste lê. */
export type NetLog = {
  constants: { logEventTypes: Record<string, number> };
  events: { type: number; params?: Record<string, unknown> }[];
};

/**
 * Eventos do Chromium que mostram um contato: uma requisição (qualquer sessão, inclusive as
 * internas, como o download de dicionários) ou uma resolução de nome, que pega também a
 * pré-busca de DNS, que não vira requisição.
 */
const CONTACT_EVENTS: Record<string, string> = {
  URL_REQUEST_START_JOB: 'url',
  HOST_RESOLVER_MANAGER_REQUEST: 'host',
};

export function contactsFromNetLog(log: NetLog): NetworkContact[] {
  const names = new Map(
    Object.entries(log.constants.logEventTypes).map(([name, id]) => [id, name]),
  );
  return log.events.flatMap(({ type, params }) => {
    const name = names.get(type);
    const field = name === undefined ? undefined : CONTACT_EVENTS[name];
    const value = field === undefined ? undefined : params?.[field];
    if (typeof value !== 'string') return [];
    const host = hostOf(value);
    return host === null ? [] : [{ host, evidence: `${name ?? '?'} ${value}` }];
  });
}

/** Primeira linha do log do Node: o gancho carregou. Não é contato. */
export const NODE_HOOK_LOADED = 'hook';

/** Linhas JSON gravadas por `tests/fixtures/capture-node-network.cjs` no processo principal. */
export function contactsFromNodeLog(text: string): NetworkContact[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .flatMap((line) => {
      const { kind, target } = JSON.parse(line) as { kind: string; target: string };
      if (kind === NODE_HOOK_LOADED) return [];
      const host = hostOf(target);
      return host === null ? [] : [{ host, evidence: `node ${kind} ${target}` }];
    });
}

/**
 * Aceita URL (`https://a.b/c`), origem com porta (`http://a.b:80`), `host:porta` ou só o host.
 * Devolve o host em minúsculas, sem colchetes de IPv6.
 */
export function hostOf(value: string): string | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `http://${value}`;
  try {
    const { hostname } = new URL(withScheme);
    return hostname === '' ? null : hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return null;
  }
}

/**
 * Destinos que o Glove pode contatar sozinho (ADR-0005), mais o que é do próprio teste.
 * `github.com` e os downloads de release só valem no app instalado (FEAT-027), mas ficam na
 * lista: o teste pega o que está fora do ADR, não o que é cedo demais.
 */
export const ADR_0005_HOSTS: readonly string[] = [
  'raw.githubusercontent.com',
  // Listas de sites de golpe e malware (FEAT-119).
  'malware-filter.gitlab.io',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
];

/** O servidor de páginas do teste: `127.0.0.1`, `localhost` e os sites simulados `*.test`. */
export function isTestServer(host: string): boolean {
  return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host.endsWith('.test');
}

export function findViolations(
  contacts: readonly NetworkContact[],
  allowed: readonly string[] = ADR_0005_HOSTS,
): NetworkContact[] {
  const seen = new Set<string>();
  return contacts.filter(({ host, evidence }) => {
    if (isTestServer(host) || allowed.includes(host)) return false;
    const key = `${host} ${evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
