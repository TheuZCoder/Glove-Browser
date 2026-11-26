import type { FingerprintTechnique } from '../../../contracts/fingerprinting';

/**
 * Detector de fingerprinting que aprende (FEAT-057, RF-PRV-19). Regras puras: quando um domínio
 * de outro site vira "fingerprinter" e a regra que o bloqueia dali em diante.
 */

/**
 * Técnicas diferentes do mesmo domínio na mesma página até ele ser aprendido. Uma só não basta:
 * gráficos e editores leem canvas, jogos leem a placa de vídeo. Quem junta duas mede o aparelho.
 */
export const TECHNIQUES_TO_LEARN = 2;

/**
 * Captchas e antifraude medem o aparelho de propósito, e bloqueá-los quebra login e pagamento.
 * Eles nunca são aprendidos; o bloqueador e as listas continuam valendo para eles.
 */
export const NEVER_LEARN: ReadonlySet<string> = new Set([
  'google.com',
  'gstatic.com',
  'recaptcha.net',
  'hcaptcha.com',
  'cloudflare.com',
  'arkoselabs.com',
  'funcaptcha.com',
  'stripe.com',
  'stripe.network',
  'paypal.com',
  'paypalobjects.com',
  'adyen.com',
  'mercadopago.com',
  'mercadolibre.com',
]);

/** O domínio passou do limite e pode ser aprendido. */
export function isFingerprinter(
  site: string,
  techniques: ReadonlySet<FingerprintTechnique>,
): boolean {
  return techniques.size >= TECHNIQUES_TO_LEARN && !NEVER_LEARN.has(site);
}

/** Regra de rede para o domínio aprendido: só quando ele aparece dentro de outro site. */
export function learnedRule(site: string): string {
  return `||${site}^$third-party`;
}
