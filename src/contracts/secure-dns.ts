/**
 * DNS sobre HTTPS (FEAT-040, RF-PRV-12). Os provedores oferecidos não guardam registro das
 * consultas por política própria; a ordem é a da tela.
 */
export const SECURE_DNS_PROVIDERS = {
  quad9: { name: 'Quad9', template: 'https://dns.quad9.net/dns-query' },
  mullvad: { name: 'Mullvad', template: 'https://dns.mullvad.net/dns-query' },
  cloudflare: { name: 'Cloudflare', template: 'https://cloudflare-dns.com/dns-query' },
} as const;

export type SecureDnsProviderId = keyof typeof SECURE_DNS_PROVIDERS;

export const SECURE_DNS_PROVIDER_IDS = Object.keys(SECURE_DNS_PROVIDERS) as SecureDnsProviderId[];

/** Endereço de servidor DoH mais longo que o Glove aceita. */
export const MAX_DOH_TEMPLATE_LENGTH = 512;

/**
 * - `automatic`: o padrão do Chromium. Usa DoH só quando o DNS do sistema já é de um provedor
 *   que oferece DoH, e cai para o DNS comum se falhar. Nenhum terceiro novo.
 * - `provider` e `custom`: todo nome vai só para aquele servidor, por HTTPS, sem cair para o DNS
 *   comum. Se ele não responder, as páginas não abrem.
 */
export type SecureDnsSettings =
  | { mode: 'automatic' }
  | { mode: 'provider'; provider: SecureDnsProviderId }
  | { mode: 'custom'; template: string };

export const AUTOMATIC_SECURE_DNS: SecureDnsSettings = { mode: 'automatic' };
