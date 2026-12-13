import type { LoadErrorKind } from '../../../contracts/browser-state';

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** As páginas cheias e a nova guia. */
const savedFormat = new Intl.DateTimeFormat('pt-BR', {
  day: 'numeric',
  month: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export const pages = {
  savedTabs: {
    title: 'Abas guardadas',
    close: 'Fechar abas guardadas',
    note: 'Ficam só neste computador, fora da memória. Ctrl+Shift+G guarda as abas da janela (menos as fixadas); abrir uma tira ela da lista.',
    privateNote:
      'Esta janela é privada: ela não guarda abas, mas pode abrir as que a janela normal guardou.',
    empty: 'Nenhuma aba guardada.',
    group: (savedAt: number, tabs: number) =>
      `Guardadas em ${savedFormat.format(savedAt)}, ${String(tabs)} ${tabs === 1 ? 'aba' : 'abas'}`,
    openAll: 'Abrir todas',
    removeAll: 'Apagar o grupo',
    openAllLabel: (group: string) => `Abrir todas: ${group}`,
    removeAllLabel: (group: string) => `Apagar o grupo: ${group}`,
    remove: (title: string) => `Apagar ${title} da lista`,
  },
  taskManager: {
    title: 'Gerenciador de tarefas',
    close: 'Fechar gerenciador de tarefas',
    note: 'Memória e CPU de cada aba, atualizadas a cada 2 segundos enquanto esta página está aberta.',
    loading: 'Medindo…',
    columns: { tab: 'Aba', memory: 'Memória', cpu: 'CPU', actions: 'Ações' },
    browser: 'Navegador (interface, GPU e rede)',
    total: 'Total',
    state: { running: 'Aberta', suspended: 'Suspensa', new: 'Nova guia' },
    active: 'em uso',
    shared: 'processo dividido com outras abas do site',
    privateTab: 'Aba privada',
    newTab: 'Nova guia',
    untitled: 'Página sem título',
    suspend: 'Suspender',
    closeTab: 'Fechar',
    suspendLabel: (name: string) => `Suspender ${name}`,
    closeLabel: (name: string) => `Fechar ${name}`,
  },
  licenses: {
    title: 'Avisos de licença de terceiros',
    close: 'Fechar avisos de licença',
    loading: 'Carregando…',
    version: (version: string) =>
      `Glove Browser ${version}. Software livre de terceiros incluído no app:`,
  },
  history: {
    title: 'Histórico',
    close: 'Fechar histórico',
    searchLabel: 'Buscar no histórico',
    searchPlaceholder: 'Buscar por endereço ou título',
    localNote: 'Fica só neste computador. Páginas visitadas há mais de 90 dias são apagadas.',
    privateNote: 'Esta janela é privada: o que você abre nela não entra no histórico.',
    empty: 'Nenhuma página no histórico ainda.',
    noResults: 'Nenhuma página encontrada.',
    found: (count: number, hasMore: boolean) => {
      if (count === 0) return 'Nenhuma página encontrada';
      if (hasMore) return `Mais de ${String(count)} páginas encontradas`;
      return count === 1 ? '1 página encontrada' : `${String(count)} páginas encontradas`;
    },
    day: (start: number, daysAgo: number) => {
      if (daysAgo === 0) return 'Hoje';
      if (daysAgo === 1) return 'Ontem';
      return dayFormat.format(start);
    },
    time: (visitedAt: number) => timeFormat.format(visitedAt),
    remove: (title: string) => `Remover ${title} do histórico`,
    loadMore: 'Mostrar mais',
    clear: 'Apagar todo o histórico',
    confirmClear: 'Apagar tudo',
    confirmClearQuestion: 'Apagar todas as páginas do histórico? Não dá para desfazer.',
    cancel: 'Cancelar',
    moreFromSite: (site: string) => `Mostrar só o histórico de ${site}`,
    onlySite: (site: string) => `Só ${site}`,
    showAll: 'Mostrar tudo',
    clearSite: (site: string) => `Apagar o histórico de ${site}`,
    confirmClearSiteQuestion: (site: string) =>
      `Apagar todas as páginas de ${site} do histórico? Não dá para desfazer.`,
    confirmClearSite: 'Apagar',
  },
  bookmarks: {
    title: 'Favoritos',
    close: 'Fechar favoritos',
    root: 'Favoritos',
    breadcrumb: 'Pasta atual',
    note: 'Ficam só neste computador. Clique na estrela da barra de endereço (ou Ctrl+D) para favoritar.',
    empty: 'Esta pasta está vazia.',
    newFolder: 'Nova pasta',
    newFolderName: 'Nome da pasta',
    create: 'Criar',
    cancel: 'Cancelar',
    save: 'Salvar',
    importFile: 'Importar HTML',
    exportFile: 'Exportar HTML',
    importBrowser: 'Importar de outro navegador',
    chooseSource: 'Importar de:',
    noSources: 'Nenhum outro navegador com favoritos foi encontrado neste computador.',
    importedFrom: (name: string, count: number) =>
      count === 0
        ? `Nenhum favorito encontrado no ${name}.`
        : `${String(count)} ${count === 1 ? 'item importado' : 'itens importados'} na pasta "Importados do ${name}".`,
    imported: (count: number) =>
      count === 0
        ? 'Nenhum favorito encontrado no arquivo.'
        : `${String(count)} ${count === 1 ? 'item importado' : 'itens importados'} na pasta "Importados".`,
    exported: 'Favoritos exportados.',
    openFolder: (title: string) => `Abrir a pasta ${title}`,
    rename: (title: string) => `Renomear ${title}`,
    renameField: 'Novo nome',
    move: (title: string) => `Mover ${title} para`,
    moveHere: 'Mover para…',
    remove: (title: string) => `Apagar ${title}`,
    confirmRemoveFolder: (title: string) => `Apagar a pasta ${title} e tudo o que há nela?`,
    confirmRemove: 'Apagar',
    up: 'Voltar à pasta de cima',
    searchLabel: 'Buscar nos favoritos',
    searchPlaceholder: 'Buscar por nome ou endereço, em todas as pastas',
    noResults: 'Nenhum favorito encontrado. Tente outra palavra ou parte do endereço.',
    found: (count: number, hasMore: boolean) => {
      if (count === 0) return 'Nenhum favorito encontrado';
      if (hasMore) return `Mais de ${String(count)} encontrados; digite mais para refinar`;
      return count === 1 ? '1 encontrado' : `${String(count)} encontrados`;
    },
    where: (folder: string) => (folder === '' ? 'em Favoritos' : `em ${folder}`),
    searchResults: 'Resultados da busca nos favoritos',
  },
  newTabPage: {
    engineChoice: {
      title: 'Qual buscador você quer usar?',
      subtitle:
        'O que você digitar na barra de endereço é pesquisado nele. Dá para trocar depois nas configurações.',
    },
    heroLabel: 'UMA INTERNET MAIS LIMPA',
    headline: 'Navegue com',
    headlineHighlight: 'liberdade.',
    subtitle: 'Mais foco. Menos interrupções. A web do seu jeito.',
    searchLabel: 'Pesquisar na web',
    searchPlaceholder: 'Explore a web ou digite uma URL...',
    searchButton: 'Pesquisar',
    quickLinks: 'ACESSO RÁPIDO',
    topSites: {
      label: 'MAIS VISITADOS',
      listLabel: 'Sites mais visitados',
      hide: (site: string) => `Tirar ${site} dos mais visitados`,
    },
    footerEngine: 'Chromium + Ghostery',
    footerOpenSource: 'Open source',
    footerExperimental: 'Versão experimental',
    tor: {
      heroLabel: 'JANELA TOR',
      headline: 'Navegação pela rede',
      headlineHighlight: 'Tor.',
      subtitle:
        'Os sites veem um IP da rede Tor, não o seu, e cada site sai por um caminho próprio. Cookies, cache e logins desta janela são apagados quando você a fecha.',
      notice:
        'Isso esconde seu IP, mas não é anonimato: os sites ainda podem reconhecer o navegador. Para anonimato forte, use o Tor Browser.',
      starting: (progress: number) => `Conectando à rede Tor… ${String(progress)}%`,
      ready: 'Conectado à rede Tor.',
      failed: 'Não foi possível conectar à rede Tor. Nenhuma página sai sem ela.',
      retry: 'Tentar de novo',
    },
    private: {
      heroLabel: 'JANELA PRIVADA',
      headline: 'Navegação',
      headlineHighlight: 'privada.',
      subtitle: 'Cookies, cache e logins desta janela são apagados quando você a fecha.',
      notice:
        'Seu provedor de internet, a rede em que você está e os sites visitados ainda veem a sua navegação e o seu IP. Arquivos que você baixar continuam no computador.',
    },
  },
  pageError: {
    title: 'Não foi possível abrir esta página',
    retry: 'Tentar novamente',
    /** Título e explicação por tipo de falha (RF-NAV-09). */
    kinds: {
      dns: {
        title: 'Este site não foi encontrado',
        text: 'O endereço não corresponde a nenhum site. Confira se está escrito certo. Se estiver, a internet ou o DNS podem estar com problema.',
      },
      offline: {
        title: 'Sem conexão com a internet',
        text: 'Confira o Wi-Fi ou o cabo de rede. O Glove tenta de novo sozinho quando a conexão voltar.',
      },
      connection: {
        title: 'Não foi possível conectar ao site',
        text: 'O site recusou ou interrompeu a conexão. Ele pode estar fora do ar, ou um firewall ou proxy pode estar bloqueando o acesso.',
      },
      proxy: {
        title: 'O proxy não respondeu',
        text: 'Esta janela sai pelo proxy configurado, e ele está fora do ar ou recusou a conexão. Para não revelar seu IP, o Glove não abre a página direto. Confira o proxy em Configurações → Proteção de IP.',
      },
      timeout: {
        title: 'O site demorou demais para responder',
        text: 'O site pode estar sobrecarregado ou a conexão está lenta. Tente de novo em alguns instantes.',
      },
      tls: {
        title: 'A conexão com este site não é segura',
        text: 'O Glove não conseguiu confirmar a identidade do site: o certificado é inválido, venceu ou a conexão foi alterada no caminho. Para proteger seus dados, a página não foi aberta.',
      },
      blocked: {
        title: 'Esta página foi bloqueada',
        text: 'O endereço está nas listas de anúncios e rastreadores que o Glove bloqueia, por isso a página não foi aberta.',
      },
      dangerous: {
        title: 'Site perigoso',
        text: 'Este endereço está numa lista pública de sites de golpe ou de vírus, conferida aqui no computador, sem mandar nada para fora. Ele pode tentar roubar senhas e dados do cartão, ou baixar um programa que danifica o computador.',
      },
      crashed: {
        title: 'Esta página parou de funcionar',
        text: 'O processo da página terminou de repente. As outras abas continuam abertas. Recarregue para abrir a página de novo.',
      },
      'out-of-memory': {
        title: 'A página usou memória demais',
        text: 'O sistema fechou a página para liberar memória. Recarregue para abrir de novo; fechar outras abas ajuda.',
      },
      unresponsive: {
        title: 'Esta página não está respondendo',
        text: 'A página travou. Você pode esperar, e ela volta sozinha se se recuperar, ou recarregar agora. Recarregar perde o que não foi salvo nela.',
      },
      unknown: {
        title: 'Não foi possível abrir esta página',
        text: 'Algo deu errado ao carregar a página. Tente de novo.',
      },
    } satisfies Record<LoadErrorKind, { title: string; text: string }>,
    httpsUnavailableTitle: 'Este site não oferece conexão segura',
    httpsUnavailableText:
      'O Glove tentou abrir o site com HTTPS e não conseguiu. Em HTTP, quem estiver na mesma rede pode ver e alterar o que você envia e recebe, como senhas e formulários.',
    retryHttps: 'Tentar de novo com HTTPS',
    continueInsecure: 'Continuar em HTTP (não seguro)',
    dangerousBack: 'Sair deste site',
    dangerousContinue: 'Abrir mesmo assim',
  },
} as const;
