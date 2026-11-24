/** Listas e regras personalizadas do bloqueador (FEAT-032, RF-ADB-07). */
export const MAX_CUSTOM_RULES_LENGTH = 100_000;
export const MAX_CUSTOM_LISTS = 5;
export const MAX_LIST_URL_LENGTH = 2048;

export type CustomList = {
  url: string;
  /** Regras que o bloqueador entendeu na última vez que a lista foi baixada. */
  ruleCount: number;
  /** Última vez que a lista foi baixada, em ISO 8601. */
  updatedAt: string;
  /** A última atualização falhou; as regras de antes continuam valendo. */
  updateFailed: boolean;
};

export type CustomFilters = {
  /** Texto das regras do usuário, como ele escreveu. */
  rules: string;
  ruleCount: number;
  lists: CustomList[];
};
