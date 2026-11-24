import type { ClearDataPeriod } from '../../contracts/clear-data';
import type { DownloadStateName } from '../../contracts/downloads';
import type { LoadErrorKind } from '../../contracts/browser-state';
import type { PermissionKind } from '../../contracts/permissions';
import type { GloveErrorCode } from '../../contracts/result';
import type { ResourceProfile, UpdateStatus } from '../../contracts/settings';

const dayFormat = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Textos da interface em pt-BR (RNF-I18N-01). Componentes não têm texto visível fixo. */
export const ptBR = {
  app: {
    name: 'Glove Browser',
    privateWindowTitle: 'Glove Browser (janela privada)',
    torWindowTitle: 'Glove Browser (janela Tor)',
    versionBadge: 'BETA 0.1',
  },
  tabs: {
    listLabel: 'Guias abertas',
    newTab: 'Nova guia',
    newTabShortcut: 'Nova guia (Ctrl+T)',
    untitled: 'Página sem título',
    close: (title: string) => `Fechar ${title}`,
    suspended: (url: string) => `${url}\nSuspensa para economizar memória. Recarrega ao abrir.`,
    privateBadge: 'Privada',
    privateBadgeTitle: 'Janela privada: nada desta janela é guardado ao fechar',
    torBadge: {
      off: 'Tor',
      starting: (progress: number) => `Tor ${String(progress)}%`,
      ready: 'Tor',
      failed: 'Tor parado',
    },
    torBadgeTitle:
      'Janela Tor: os sites veem um IP da rede Tor, e nada desta janela é guardado ao fechar',
  },
  toolbar: {
    proxied: 'Esta janela usa o proxy',
    back: 'Voltar',
    backShortcut: 'Voltar (Alt+←)',
    forward: 'Avançar',
    forwardShortcut: 'Avançar (Alt+→)',
    reload: 'Recarregar',
    reloadShortcut: 'Atualizar (Ctrl+R)',
    stop: 'Parar carregamento',
    home: 'Página inicial',
    privateWindow: 'Nova janela privada',
    privateWindowShortcut: 'Nova janela privada (Ctrl+Shift+N)',
    torWindow: 'Nova janela Tor',
    settings: 'Configurações',
    history: 'Histórico',
    historyShortcut: 'Histórico (Ctrl+H)',
    bookmarks: 'Favoritos',
    bookmarksShortcut: 'Favoritos (Ctrl+Shift+O)',
  },
  addressBar: {
    label: 'Barra de endereço',
    placeholder: 'Pesquisar ou digitar um endereço',
    clear: 'Limpar endereço',
    bookmarkLabel: 'Favoritar esta página',
    suggestions: 'Sugestões do histórico e dos favoritos',
    fromBookmarks: 'Favorito',
    fromHistory: 'Histórico',
    bookmark: 'Favoritar esta página (Ctrl+D)',
    unbookmark: 'Tirar dos favoritos (Ctrl+D)',
    secure: 'Conexão HTTPS',
    insecure: 'Conexão HTTP',
    zoomLabel: (percent: number) => `Zoom de ${String(percent)}%. Voltar para 100%`,
    resetZoom: 'Voltar o zoom para 100% (Ctrl+0)',
  },
  find: {
    label: 'Buscar na página',
    placeholder: 'Buscar na página',
    previous: 'Resultado anterior (Shift+Enter)',
    next: 'Próximo resultado (Enter)',
    close: 'Fechar busca (Esc)',
    /** `null` enquanto o primeiro resultado não chegou. */
    count: (result: { activeMatch: number; matches: number } | null) => {
      if (result === null) return '';
      if (result.matches === 0) return 'Nenhum resultado';
      return `${result.activeMatch} de ${result.matches}`;
    },
  },
  mediaCapture: {
    label: (kinds: readonly ('camera' | 'microphone')[]) => {
      if (kinds.length > 1) return 'Câmera e microfone em uso nesta guia';
      return kinds[0] === 'camera' ? 'Câmera em uso nesta guia' : 'Microfone em uso nesta guia';
    },
    hint: 'O aviso some quando você sai da página ou fecha a guia.',
  },
  downloads: {
    title: 'Downloads',
    subtitle: 'Desta sessão. Os arquivos ficam na pasta mesmo depois de limpar a lista.',
    buttonLabel: (active: number) =>
      active === 0
        ? 'Downloads'
        : active === 1
          ? 'Downloads: 1 em andamento'
          : `Downloads: ${String(active)} em andamento`,
    close: 'Fechar downloads',
    clear: 'Limpar lista',
    pause: (name: string) => `Pausar ${name}`,
    resume: (name: string) => `Continuar ${name}`,
    cancel: (name: string) => `Cancelar ${name}`,
    showInFolder: (name: string) => `Mostrar ${name} na pasta`,
    progressLabel: (name: string) => `Progresso de ${name}`,
    status: (
      item: { state: DownloadStateName; receivedBytes: number; totalBytes: number },
      format: (bytes: number) => string,
    ) => {
      const received = format(item.receivedBytes);
      const total = item.totalBytes > 0 ? ` de ${format(item.totalBytes)}` : '';
      switch (item.state) {
        case 'progressing':
          return `${received}${total}`;
        case 'paused':
          return `Pausado · ${received}${total}`;
        case 'completed':
          return `Concluído · ${received}`;
        case 'cancelled':
          return 'Cancelado';
        case 'interrupted':
          return 'Falhou';
      }
    },
  },
  popups: {
    buttonTitle: 'Pop-ups bloqueados',
    buttonLabel: (count: number) =>
      count === 1 ? '1 pop-up bloqueado nesta página' : `${count} pop-ups bloqueados nesta página`,
    title: 'Pop-ups bloqueados',
    subtitle: 'A página tentou abrir sem você clicar',
    close: 'Fechar lista de pop-ups',
    open: 'Abrir',
    openLabel: (url: string) => `Abrir pop-up ${url}`,
    footnote: 'Abre numa aba nova. Pop-ups que você pede com um clique abrem sozinhos.',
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
  externalProtocol: {
    /** Nome amigável do aplicativo pelo esquema; sem nome conhecido, mostra o esquema. */
    app: (scheme: string) =>
      (
        ({
          mailto: 'o seu aplicativo de e-mail',
          tel: 'o aplicativo de telefone',
          sms: 'o aplicativo de mensagens',
          callto: 'o aplicativo de chamadas',
          magnet: 'o seu aplicativo de torrent',
          webcal: 'o seu calendário',
        }) as Record<string, string | undefined>
      )[scheme] ?? `um aplicativo (${scheme}:)`,
    title: (site: string | null, app: string) =>
      site === null ? `Esta página quer abrir ${app}` : `${site} quer abrir ${app}`,
    note: 'O Glove não sabe o que o outro aplicativo vai fazer com este endereço.',
    open: 'Abrir',
    cancel: 'Cancelar',
  },
  permissions: {
    wants: 'quer:',
    kinds: {
      camera: 'Usar a sua câmera',
      microphone: 'Usar o seu microfone',
      geolocation: 'Saber a sua localização',
      notifications: 'Mostrar notificações',
      'clipboard-read': 'Ler o que você copiou (área de transferência)',
      midi: 'Usar os seus dispositivos MIDI',
    } satisfies Record<PermissionKind, string>,
    allowOnce: 'Permitir desta vez',
    allowAlways: 'Sempre neste site',
    block: 'Bloquear',
    privateNote: 'Janela privada: a sua escolha não é guardada.',
  },
  settings: {
    title: 'Configurações',
    close: 'Fechar configurações',
    search: { title: 'Buscador' },
    resources: {
      title: 'Uso de memória',
      profiles: {
        economy: { name: 'Economia', hint: 'Suspende abas paradas há 5 minutos' },
        balanced: { name: 'Equilíbrio', hint: 'Suspende abas paradas há 30 minutos' },
        performance: { name: 'Desempenho', hint: 'Nunca suspende abas' },
      } satisfies Record<ResourceProfile, { name: string; hint: string }>,
    },
    privacy: {
      title: 'Privacidade',
      thirdPartyCookies: 'Bloquear cookies de terceiros',
      thirdPartyCookiesHint: 'Alguns logins embutidos em outros sites podem deixar de funcionar.',
      restartNotice: 'Reinicie o Glove para a mudança valer.',
    },
    proxy: {
      title: 'Proteção de IP',
      intro:
        'Com um proxy, os sites veem o IP do proxy, não o seu, e os nomes dos sites são resolvidos por ele. Se o proxy cair, as páginas não abrem: o Glove nunca sai direto.',
      limits:
        'Isso não é anonimato: os sites ainda podem reconhecer o navegador. Para anonimato forte, use o Tor Browser.',
      kind: 'Tipo',
      host: 'Endereço do proxy',
      port: 'Porta',
      where: 'Onde usar',
      normalWindows: 'Usar nas janelas normais',
      privateWindows: 'Usar nas janelas privadas',
      save: 'Salvar proxy',
      remove: 'Remover proxy',
      saved: 'Proxy salvo.',
      removed: 'Proxy removido. As janelas voltam a sair direto.',
      current: (address: string) => `Em uso: ${address}`,
      none: 'Nenhum proxy configurado.',
    },
    secureDns: {
      title: 'DNS seguro',
      intro:
        'Antes de abrir um site, o navegador pergunta o endereço dele a um servidor de DNS. Com DNS sobre HTTPS, essa pergunta vai criptografada: a rede e o provedor de internet não veem quais sites você abre.',
      automatic: 'Automático',
      automaticHint:
        'Usa DNS sobre HTTPS só se o seu DNS já oferecer. Não envia nada a um servidor novo.',
      providerHint: 'Todos os nomes vão para este servidor, criptografados.',
      custom: 'Outro servidor',
      customHint: 'Um servidor de DNS sobre HTTPS que você confia.',
      template: 'Endereço do servidor',
      save: 'Salvar servidor',
      saved: 'DNS seguro salvo.',
      strictNote:
        'Com um servidor escolhido, o Glove não usa o DNS comum: se o servidor cair, as páginas não abrem. Janelas com proxy ou Tor continuam resolvendo os nomes pelo proxy.',
    },
    startup: {
      title: 'Ao abrir o Glove',
      restore: 'Reabrir as abas da última vez',
      restoreHint:
        'Só as abas das janelas normais, nunca as privadas. Elas carregam quando você as abre.',
    },
    updates: {
      title: 'Atualizações',
      auto: 'Atualizar o Glove automaticamente',
      autoHint:
        'Confere uma vez por dia nos releases do GitHub, sem nenhum identificador seu. A versão nova é instalada quando você fecha o Glove.',
      status: {
        unsupported: 'Disponível só no Glove instalado.',
        off: 'Desligado: acompanhe os releases para receber correções de segurança.',
        idle: 'Você está na versão mais recente.',
        checking: 'Conferindo…',
        downloading: 'Baixando a versão nova…',
        ready: 'Versão nova pronta: é instalada quando você fechar o Glove.',
        error: 'Não deu para conferir agora; tenta de novo amanhã.',
      } satisfies Record<UpdateStatus, string>,
    },
    about: {
      title: 'Sobre o Glove',
      licenses: 'Avisos de licença de terceiros',
      licensesHint: 'Electron, Chromium, listas de filtros e as bibliotecas que o Glove usa.',
      open: 'Ver',
      taskManager: 'Gerenciador de tarefas',
      taskManagerHint: 'Memória e CPU de cada aba (Shift+Esc).',
    },
    downloads: {
      title: 'Downloads',
      ask: 'Perguntar onde salvar cada arquivo',
      askHint: 'Desligado, os arquivos vão direto para a pasta Downloads do sistema.',
    },
    blocker: {
      title: 'Bloqueador',
      exceptions: 'Sites com a proteção desligada',
      noExceptions: 'Nenhum site liberado.',
      protectAgain: (site: string) => `Proteger ${site} de novo`,
      protectAgainShort: 'Proteger',
    },
    customFilters: {
      rulesTitle: 'Minhas regras',
      rulesHint:
        'Uma regra por linha, no formato do Adblock Plus ou do uBlock Origin. Linhas com ! são comentários.',
      rulesPlaceholder: '||anuncios.example^\nexample.com##.banner',
      saveRules: 'Salvar regras',
      saved: (count: number) =>
        count === 1 ? '1 regra em uso.' : `${String(count)} regras em uso.`,
      listsTitle: 'Listas a mais',
      noLists: 'Nenhuma lista a mais. As listas embutidas continuam valendo.',
      listUrl: 'Endereço da lista (https)',
      addList: 'Adicionar lista',
      adding: 'Baixando…',
      removeShort: 'Remover',
      removeList: (url: string) => `Remover a lista ${url}`,
      listInfo: (count: number, updatedAt: string, failed: boolean) => {
        const date = new Date(updatedAt).toLocaleDateString('pt-BR');
        const rules = count === 1 ? '1 regra' : `${String(count)} regras`;
        return failed ? `${rules} · não atualizou em ${date}` : `${rules} · baixada em ${date}`;
      },
    },
    clearData: {
      title: 'Limpar dados de navegação',
      period: 'Período',
      periods: {
        hour: 'Última hora',
        day: 'Últimas 24 horas',
        week: 'Últimos 7 dias',
        month: 'Últimas 4 semanas',
        all: 'Desde sempre',
      } satisfies Record<ClearDataPeriod, string>,
      site: 'Só deste site (opcional)',
      sitePlaceholder: 'exemplo.com',
      what: 'O que apagar',
      kinds: {
        history: 'Histórico e abas fechadas',
        siteData: 'Cookies e dados de sites',
        cache: 'Imagens e arquivos em cache',
        permissions: 'Permissões lembradas',
      },
      hint: 'O período vale para o histórico. Cookies, cache e permissões saem inteiros, ou só do site escolhido. Janelas privadas não guardam nada.',
      submit: 'Apagar dados',
      busy: 'Apagando…',
      done: 'Dados apagados.',
    },
    permissions: {
      title: 'Permissões lembradas',
      empty: 'Nenhuma permissão lembrada.',
      kinds: {
        camera: 'Câmera',
        microphone: 'Microfone',
        geolocation: 'Localização',
        notifications: 'Notificações',
        'clipboard-read': 'Área de transferência',
        midi: 'MIDI',
      } satisfies Record<PermissionKind, string>,
      decision: { allow: 'permitida', block: 'bloqueada' },
      forget: (site: string, kind: string) => `Esquecer ${kind} de ${site}`,
      forgetShort: 'Esquecer',
    },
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
