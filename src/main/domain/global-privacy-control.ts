/**
 * Global Privacy Control (RF-PRV-23, FEAT-076): todo pedido diz ao site que o usuário não quer
 * que os dados dele sejam vendidos ou compartilhados. Leis como a CCPA (Califórnia) obrigam o site
 * a respeitar esse sinal. Especificação: https://privacycg.github.io/gpc-spec/
 */
export const GPC_HEADER = 'Sec-GPC';
export const GPC_VALUE = '1';

/** Os cabeçalhos com `Sec-GPC: 1`, ou os mesmos, sem cópia, quando ele já está lá. */
export function withGlobalPrivacyControl(headers: Record<string, string>): Record<string, string> {
  const present = Object.keys(headers).some((name) => name.toLowerCase() === 'sec-gpc');
  return present ? headers : { ...headers, [GPC_HEADER]: GPC_VALUE };
}
