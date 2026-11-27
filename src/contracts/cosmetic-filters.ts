/**
 * Mensagens do script cosmético das abas para o bloqueador (BUG-004). Não são da UI: só o
 * preload das abas (mundo isolado, fora do alcance dos scripts da página) as envia.
 */
export const COSMETIC_CHANNELS = {
  /**
   * Síncrono, no início de cada documento: aplica o CSS do site e responde com os scriptlets
   * (`string[]`), ou `null` se a página não tem proteção cosmética. Tem de ser síncrono: os scriptlets precisam rodar antes do primeiro script
   * da página, senão chegam depois de o YouTube ler a resposta do player com os anúncios.
   */
  start: 'glove-cosmetic:start',
  /** Ids, classes e links novos no DOM (`CosmeticFeatures`); responde com mais CSS, se houver. */
  features: 'glove-cosmetic:features',
} as const;

export type CosmeticFeatures = { ids: string[]; classes: string[]; hrefs: string[] };

/** Itens de cada lista por mensagem, no máximo; o monitor do DOM manda só o que é novo. */
export const MAX_COSMETIC_FEATURES = 4096;
