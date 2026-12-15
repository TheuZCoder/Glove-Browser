/** A janela: abas, barra, endereço, busca na página e indicadores. */
export const chrome = {
  app: {
    name: 'Glove Browser',
    privateWindowTitle: 'Glove Browser (janela privada)',
    torWindowTitle: 'Glove Browser (janela Tor)',
    versionBadge: (version: string) => `BETA ${version}`,
  },
  tabs: {
    listLabel: 'Guias abertas',
    newTab: 'Nova guia',
    newTabShortcut: 'Nova guia (Ctrl+T)',
    untitled: 'Página sem título',
    close: (title: string) => `Fechar ${title}`,
    mute: (title: string) => `Silenciar ${title} (Ctrl+M)`,
    unmute: (title: string) => `Devolver o som de ${title} (Ctrl+M)`,
    audibleDescription: 'Tocando som',
    mutedDescription: 'Silenciada',
    pinnedDescription: 'Fixada',
    splitDescription: 'Na tela dividida',
    splitDivider: 'Divisória entre as duas abas',
    splitDividerHint:
      'Arraste, ou use as setas, para mudar o tamanho das metades; clique duas vezes para igualar',
    card: {
      suspended: 'Suspensa: não gasta memória',
      measuring: 'Medindo a memória…',
      memory: (amount: string, tabs: number) =>
        tabs > 1 ? `Este site, em ${String(tabs)} abas: ${amount}` : `Este site: ${amount}`,
      suspend: 'Suspender',
      suspendTitle: 'Suspender a aba e liberar a memória dela; ela recarrega ao voltar',
    },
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
    torNewIdentity: 'Nova identidade',
    torNewIdentityTitle:
      'Nova identidade: fecha esta janela, abre uma vazia e troca os circuitos do Tor',
  },
  toolbar: {
    proxied: 'Esta janela usa o proxy',
    onionLocation: '.onion disponível',
    onionLocationTitle:
      'Este site tem um endereço .onion: abrir por ele, sem passar por um nó de saída do Tor',
    back: 'Voltar',
    backShortcut: 'Voltar (Alt+←). Segure ou use o botão direito para ver a lista',
    forward: 'Avançar',
    forwardShortcut: 'Avançar (Alt+→). Segure ou use o botão direito para ver a lista',
    reload: 'Recarregar',
    reloadShortcut: 'Atualizar (Ctrl+R ou F5; Ctrl+Shift+R sem o cache)',
    stop: 'Parar carregamento',
    home: 'Página inicial',
    privateWindow: 'Nova janela privada',
    privateWindowShortcut: 'Nova janela privada (Ctrl+Shift+N)',
    presenting: 'Modo tela compartilhada',
    presentingShortcut:
      'Modo tela compartilhada (Alt+Shift+P): esconde as outras abas, as sugestões, o histórico e os downloads',
    presentingOn: 'Apresentando',
    gameMode: 'Modo jogo',
    gameModeShortcut:
      'Modo jogo (Alt+Shift+G): congela as abas de fundo, usa as regras do Economia e pausa os downloads enquanto você joga',
    gameModeOn: 'Jogando',
    torWindow: 'Nova janela Tor',
    settings: 'Configurações',
    history: 'Histórico',
    historyShortcut: 'Histórico (Ctrl+H)',
    bookmarks: 'Favoritos',
    bookmarksShortcut: 'Favoritos (Ctrl+Shift+O)',
  },
  /** Barra de favoritos (FEAT-162). */
  bookmarksBar: {
    label: 'Barra de favoritos',
    empty: 'Favorite um site com Ctrl+D para ele aparecer aqui.',
    allBookmarks: 'Todos os favoritos',
    folder: (title: string) => `Pasta ${title}`,
    untitled: 'Sem título',
  },
  addressBar: {
    label: 'Barra de endereço',
    placeholder: 'Pesquisar ou digitar um endereço',
    clear: 'Limpar endereço',
    bookmarkLabel: 'Favoritar esta página',
    suggestions: 'Sugestões do histórico e dos favoritos',
    fromBookmarks: 'Favorito',
    fromHistory: 'Histórico',
    switchToTab: 'Ir para a aba',
    searchIn: (term: string, site: string) => `Buscar “${term}” em ${site}`,
    bookmark: 'Favoritar esta página (Ctrl+D)',
    unbookmark: 'Tirar dos favoritos (Ctrl+D)',
    secure: 'Conexão HTTPS',
    insecure: 'Conexão HTTP',
    zoomLabel: (percent: number) => `Zoom de ${String(percent)}%. Voltar para 100%`,
    resetZoom: 'Voltar o zoom para 100% (Ctrl+0)',
    reader: 'Modo leitura',
    readerShortcut: 'Modo leitura (Ctrl+Alt+R): mostra só o texto e tira a página da memória',
    miniPlayer: 'Modo mini',
    miniPlayerOpen: 'Modo mini (Ctrl+Shift+M): o vídeo numa janelinha por cima de tudo',
    miniPlayerClose: 'Devolver o vídeo à página (Ctrl+Shift+M)',
    lookalike: {
      chip: 'Disfarçado',
      explanation: (shown: string, looksLike: string | null) =>
        looksLike === null
          ? `Endereço disfarçado: ${shown} mistura letras de outro alfabeto com as latinas. Não digite senha nem dados de pagamento sem ter certeza do site.`
          : `Endereço disfarçado: ${shown} usa letras de outro alfabeto e se parece com ${looksLike}, mas não é. Não digite senha nem dados de pagamento.`,
    },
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
    label: (kinds: readonly ('camera' | 'microphone' | 'screen')[]) => {
      const names = { camera: 'câmera', microphone: 'microfone', screen: 'tela compartilhada' };
      const list = kinds.map((kind) => names[kind]);
      const joined =
        list.length > 1 ? `${list.slice(0, -1).join(', ')} e ${list.at(-1) ?? ''}` : list.join('');
      return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} em uso nesta guia`;
    },
    hint: 'O aviso some quando você sai da página ou fecha a guia.',
  },
} as const;
