import type { GloveErrorCode } from '../../../contracts/result';

/** Alertas e mensagens de erro. */
export const feedback = {
  toast: {
    close: 'Fechar alerta',
  },
  errors: {
    UNAUTHORIZED_SENDER: 'Esta ação só pode ser executada pela interface do navegador.',
    INVALID_INPUT: 'Pedido inválido.',
    INVALID_ADDRESS: 'Digite um endereço HTTP ou HTTPS válido, ou um termo para pesquisar.',
    TAB_LIMIT_REACHED: 'Você atingiu o limite de abas abertas. Feche uma aba para abrir outra.',
    PREFERENCES_WRITE_FAILED:
      'A mudança vale nesta sessão, mas não foi possível salvá-la para a próxima.',
    NO_ARTICLE: 'Esta página não tem um artigo para o modo leitura.',
    WRONG_PASSWORD:
      'A senha não abre este backup. Confira a senha; o arquivo também pode estar danificado.',
    INTERNAL: 'Algo deu errado no navegador. Tente novamente.',
  } satisfies Record<GloveErrorCode, string>,
} as const;
