/**
 * Parâmetros de rastreamento removidos dos endereços antes de navegar (RF-PRV-09). Só os que
 * servem apenas para medir cliques e campanhas: tirá-los não muda a página.
 */
const TRACKING_PARAMS: ReadonlySet<string> = new Set([
  // Google, Microsoft e outros anúncios.
  'gclid',
  'gclsrc',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'yclid',
  'twclid',
  'ttclid',
  'li_fat_id',
  // Redes sociais.
  'fbclid',
  'igshid',
  'igsh',
  // E-mail marketing (Mailchimp, HubSpot, Marketo, Vero).
  'mc_eid',
  '_hsenc',
  '_hsmi',
  '__hssc',
  '__hstc',
  '__hsfp',
  'hsctatracking',
  'mkt_tok',
  'vero_id',
  'vero_conv',
  // Outros.
  'oly_anon_id',
  'oly_enc_id',
  '_openstat',
  'rb_clickid',
  's_cid',
  'wickedid',
]);

/** Prefixos de famílias inteiras: `utm_source`, `utm_medium`... */
const TRACKING_PREFIXES = ['utm_'] as const;

function isTrackingParam(name: string): boolean {
  const lower = name.toLowerCase();
  return TRACKING_PARAMS.has(lower) || TRACKING_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/**
 * O endereço sem os parâmetros de rastreamento, ou `null` se não havia nenhum (ou se ele não é
 * HTTP/HTTPS). O resto do endereço, inclusive a ordem dos outros parâmetros e o `#`, fica igual.
 */
export function withoutTrackingParams(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.search === '') return null;
  const names = [...new Set(parsed.searchParams.keys())].filter(isTrackingParam);
  if (names.length === 0) return null;
  for (const name of names) parsed.searchParams.delete(name);
  return parsed.toString();
}
