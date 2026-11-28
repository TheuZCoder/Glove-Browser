/** Técnicas que a sonda das páginas observa (FEAT-057). */
export const FINGERPRINT_TECHNIQUES = ['canvas', 'webgl', 'audio', 'fonts'] as const;
export type FingerprintTechnique = (typeof FINGERPRINT_TECHNIQUES)[number];

/** Mensagem do script das páginas ao processo principal. Não é da UI. */
export const FINGERPRINT_CHANNEL = 'glove-fingerprint:signal';

export type FingerprintSignal = { scriptUrl: string; technique: FingerprintTechnique };
