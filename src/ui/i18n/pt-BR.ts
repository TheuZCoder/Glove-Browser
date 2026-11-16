import type { GloveErrorCode } from '../../contracts/result';

/** Textos da interface em pt-BR (RNF-I18N-01). Componentes não têm texto visível fixo. */
export const ptBR = {
  app: {
    name: 'Glove Browser',
    versionBadge: 'BETA 0.1',
  },
  tabs: {
    listLabel: 'Guias abertas',
    newTab: 'Nova guia',
    newTabShortcut: 'Nova guia (Ctrl+T)',
    untitled: 'Página sem título',
    close: (title: string) => `Fechar ${title}`,
  },
  toolbar: {
    back: 'Voltar',
    backShortcut: 'Voltar (Alt+←)',
    forward: 'Avançar',
    forwardShortcut: 'Avançar (Alt+→)',
    reload: 'Recarregar',
    reloadShortcut: 'Atualizar (Ctrl+R)',
    stop: 'Parar carregamento',
    home: 'Página inicial',
  },
  addressBar: {
    label: 'Barra de endereço',
    placeholder: 'Pesquisar ou digitar um endereço',
    clear: 'Limpar endereço',
    secure: 'Conexão HTTPS',
    insecure: 'Conexão HTTP',
  },
  protection: {
    buttonTitle: 'Painel de privacidade',
    title: 'Proteção Glove',
    subtitle: 'Anúncios e rastreadores',
    closePanel: 'Fechar painel',
    toggleLabel: 'Bloqueio integrado',
    siteToggleLabel: 'Proteção neste site',
    filterUpdatesLabel: 'Atualizar listas automaticamente',
    /** `updatedAt` em ISO 8601, ou `null` enquanto nenhuma lista carregou. */
    filterLists: (updatedAt: string | null, updateFailed: boolean) => {
      if (updatedAt === null) return 'Listas de filtros ainda não carregadas';
      const date = new Date(updatedAt).toLocaleDateString('pt-BR');
      return updateFailed
        ? `Não foi possível atualizar. Em uso: listas de ${date}`
        : `Listas de ${date}`;
    },
    footnote: 'Desligar neste site vale para todas as páginas dele.',
    buttonLabel: (status: string, blocked: number) =>
      blocked > 0
        ? `Proteção: ${status}. ${blocked} ${blocked === 1 ? 'item bloqueado' : 'itens bloqueados'} nesta página`
        : `Proteção: ${status}`,
    thisPage: 'Nesta página',
    ads: 'Anúncios',
    trackers: 'Rastreadores',
    session: (total: number) => `${total} bloqueados desde que o Glove abriu`,
    status: {
      disabled: 'Desativado',
      allowed: 'Liberado',
      unavailable: 'Indisponível',
      active: 'Protegido',
      starting: 'Iniciando',
    },
    description: {
      disabled: 'A proteção de navegação está desativada.',
      allowed: 'A proteção está desligada neste site. Os outros sites continuam protegidos.',
      unavailable:
        'Não foi possível carregar as listas de filtros. A navegação continua, mas sem bloqueio.',
      active: 'Filtros de rede e cosméticos ativados para as páginas visitadas.',
      starting: 'Inicializando o motor de filtros...',
    },
  },
  newTabPage: {
    heroLabel: 'UMA INTERNET MAIS LIMPA',
    headline: 'Navegue com',
    headlineHighlight: 'liberdade.',
    subtitle: 'Mais foco. Menos interrupções. A web do seu jeito.',
    searchLabel: 'Pesquisar na web',
    searchPlaceholder: 'Explore a web ou digite uma URL...',
    searchButton: 'Pesquisar',
    quickLinks: 'ACESSO RÁPIDO',
    footerEngine: 'Chromium + Ghostery',
    footerOpenSource: 'Open source',
    footerExperimental: 'Versão experimental',
  },
  pageError: {
    title: 'Não foi possível abrir esta página',
    retry: 'Tentar novamente',
  },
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
    INTERNAL: 'Algo deu errado no navegador. Tente novamente.',
  } satisfies Record<GloveErrorCode, string>,
} as const;
