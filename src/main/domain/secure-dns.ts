import {
  SYSTEM_SECURE_DNS,
  MAX_DOH_TEMPLATE_LENGTH,
  SECURE_DNS_PROVIDERS,
  type SecureDnsProviderId,
  type SecureDnsSettings,
} from '../../contracts/secure-dns';

/** O que `app.configureHostResolver` do Electron recebe, só com o que o Glove usa. */
export type HostResolverOptions = {
  secureDnsMode: 'off' | 'secure';
  secureDnsServers: string[];
};

/** A parte `{?dns}` do modelo da RFC 8484, que o Chromium preenche no método GET. */
const DNS_VARIABLE = /\{\?dns\}$/;

/**
 * Confere o endereço de um servidor DoH digitado pelo usuário. Só `https://`, sem usuário ou
 * senha (iriam a cada consulta) e sem fragmento. Aceita o `{?dns}` final do modelo GET.
 * Devolve o endereço limpo, ou `null`.
 */
export function normalizeDohTemplate(text: string): string | null {
  const value = text.trim();
  if (value.length === 0 || value.length > MAX_DOH_TEMPLATE_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value.replace(DNS_VARIABLE, ''));
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname === '') return null;
  if (url.username !== '' || url.password !== '' || url.hash !== '') return null;
  if (/[\s{}]/.test(value.replace(DNS_VARIABLE, ''))) return null;
  return value;
}

/** O servidor que o Glove vai usar; `null` no DNS do sistema. */
export function dohTemplateOf(settings: SecureDnsSettings): string | null {
  if (settings.mode === 'provider') return SECURE_DNS_PROVIDERS[settings.provider].template;
  if (settings.mode === 'custom') return settings.template;
  return null;
}

/**
 * O DNS do sistema é `off`, e não o `automatic` do Electron: no automático, o Chromium troca
 * sozinho o DNS do sistema pelo DoH do mesmo provedor (8.8.8.8 vira `dns.google`), uma
 * requisição que o ADR-0005 não lista. O `off` é o que o Electron já faz sem configuração.
 */
export function hostResolverOptions(settings: SecureDnsSettings): HostResolverOptions {
  const template = dohTemplateOf(settings);
  return template === null
    ? { secureDnsMode: 'off', secureDnsServers: [] }
    : { secureDnsMode: 'secure', secureDnsServers: [template] };
}

function isProviderId(value: unknown): value is SecureDnsProviderId {
  return typeof value === 'string' && Object.hasOwn(SECURE_DNS_PROVIDERS, value);
}

/** Lê o que veio do disco; qualquer coisa estranha volta ao DNS do sistema. */
export function normalizeSecureDnsSettings(raw: unknown): SecureDnsSettings {
  if (typeof raw !== 'object' || raw === null) return SYSTEM_SECURE_DNS;
  const { mode, provider, template } = raw as Record<string, unknown>;
  if (mode === 'provider' && isProviderId(provider)) return { mode, provider };
  if (mode === 'custom' && typeof template === 'string') {
    const checked = normalizeDohTemplate(template);
    if (checked !== null) return { mode, template: checked };
  }
  return SYSTEM_SECURE_DNS;
}
