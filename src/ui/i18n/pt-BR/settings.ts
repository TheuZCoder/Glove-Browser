import type { ClearDataPeriod } from '../../../contracts/clear-data';
import type { PermissionKind } from '../../../contracts/permissions';
import type { SyncProblem } from '../../../contracts/sync';
import type { Appearance, ResourceProfile, UpdateStatus } from '../../../contracts/settings';
import type { SettingsGroupId, SettingsSectionId } from '../../features/settings/settings-catalog';
import { keyboardShortcuts, keyboardShortcutsKeywords } from './keyboard-shortcuts';
import { udpSites } from './udp-sites';
import { virtualGamepad } from './virtual-gamepad';

const momentFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
const clockFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** "49 min", "1 h 05 min"; menos de um minuto não vira zero. */
function durationOf(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return 'menos de 1 min';
  if (minutes < 60) return `${String(minutes)} min`;
  const rest = String(minutes % 60).padStart(2, '0');
  return `${String(Math.floor(minutes / 60))} h ${rest} min`;
}

/** A página de configurações (FEAT-008). */
export const settings = {
  settings: {
    title: 'Configurações',
    close: 'Fechar configurações',
    subtitle: 'As mudanças valem na hora.',
    searchLabel: 'Buscar nas configurações',
    searchPlaceholder: 'Buscar configuração, por exemplo proxy, cookies ou tema',
    searchResult: (count: number) =>
      count === 1 ? '1 seção encontrada' : `${String(count)} seções encontradas`,
    noResults: (query: string) => `Nenhuma configuração encontrada para "${query}".`,
    navLabel: 'Seções das configurações',
    groups: {
      general: 'Geral',
      privacy: 'Privacidade e segurança',
      blocker: 'Bloqueador',
      network: 'Rede',
      performance: 'Desempenho',
      about: 'Sobre',
    } satisfies Record<SettingsGroupId, string>,
    /** Palavras que a busca também acha em cada seção, além do título (FEAT-081). */
    keywords: {
      search:
        'buscador pesquisa mecanismo padrão duckduckgo brave startpage mojeek google atalhos palavra wikipédia youtube',
      appearance:
        'tema escuro claro modo noturno dark cores sistema escurecer sites animações movimento gif acessibilidade barra de favoritos',
      video:
        'vídeo youtube modo mini flutuante picture-in-picture pip janela pequena por cima jogos canto da tela',
      startup:
        'iniciar abrir restaurar sessão abas da última vez guardar paradas arquivar esquecidas',
      downloads: 'baixar arquivos pasta salvar onde',
      sync: 'sincronizar sincronização pasta syncthing onedrive google drive dois computadores favoritos',
      keyboardShortcuts: keyboardShortcutsKeywords,
      virtualGamepad: virtualGamepad.keywords,
      backup:
        'backup cópia exportar importar restaurar senha trocar de computador favoritos configurações',
      privacy:
        'cookies de terceiros rastreamento cofre fingerprinting impressão digital links externos quarentena',
      clearData: 'apagar histórico cache cookies dados de sites limpar',
      clearOnExit: 'fechar sair apagar cookies dados sites mantidos faxina esquecidos login',
      permissions: 'câmera microfone localização notificações sites permitida bloqueada',
      diary: 'câmera microfone permissões uso registro quando duração',
      blocker: 'anúncios propagandas adblock rastreadores listas filtros regras exceções',
      proxy: 'proxy socks5 http endereço ip anonimato tor vpn',
      udpSites: udpSites.keywords,
      secureDns: 'dns doh https quad9 mullvad cloudflare resolver nomes',
      resources:
        'memória ram cpu desempenho economia equilíbrio suspender abas limite bateria notebook energia',
      updates: 'atualização automática versão nova',
      about: 'versão licenças gerenciador de tarefas conexões rastreadores quem te segue',
    } satisfies Record<SettingsSectionId, string>,
    search: { title: 'Buscador' },
    keyboardShortcuts,
    virtualGamepad,
    udpSites,
    searchShortcuts: {
      title: 'Atalhos de busca',
      hint: 'Na barra, a palavra, um espaço e o termo buscam direto no site: "w gato" busca "gato" na Wikipédia, sem passar pelo buscador.',
      builtIn: 'do Glove',
      addTitle: 'Novo atalho de busca',
      keyword: 'Palavra',
      name: 'Nome do site',
      url: 'Endereço da busca, com %s no lugar do termo',
      add: 'Adicionar atalho',
      saved: 'Atalhos de busca salvos.',
      remove: (keyword: string) => `Apagar o atalho ${keyword}`,
      removeShort: 'Apagar',
    },
    appearance: {
      title: 'Aparência',
      options: {
        system: { name: 'Sistema', hint: 'Igual ao tema do computador' },
        light: { name: 'Claro', hint: 'Interface clara e sites no tema claro' },
        dark: { name: 'Escuro', hint: 'Interface escura e sites no tema escuro, se tiverem' },
      } satisfies Record<Appearance, { name: string; hint: string }>,
      note: 'Vale para a interface e para os sites que têm tema claro e escuro. Janelas privadas ficam sempre escuras.',
      forceDark: 'Escurecer também sites sem tema escuro',
      forceDarkHint:
        'O Chromium escurece as cores ao desenhar a página. Pode errar em imagens e gráficos e gasta um pouco mais de CPU.',
      bookmarksBar: 'Barra de favoritos',
      bookmarksBarHint:
        'Os favoritos da raiz ficam a um clique, abaixo da barra de endereço; pastas abrem um menu. Também com Ctrl+Shift+B.',
      lessMotion: 'Menos animações',
      lessMotionHint:
        'Os sites recebem o pedido de reduzir o movimento e os GIFs tocam uma vez só e param. Ajuda quem enjoa com movimento e poupa CPU.',
    },
    resources: {
      title: 'Uso de memória',
      profiles: {
        economy: {
          name: 'Economia',
          hint: 'Suspende abas paradas há 5 minutos, freia sites que passam de 30% de CPU e para vídeos e fontes de páginas com mais de 3 MB',
        },
        balanced: {
          name: 'Equilíbrio',
          hint: 'Suspende abas paradas há 30 minutos e freia sites que passam de 60% de CPU',
        },
        performance: { name: 'Desempenho', hint: 'Nunca suspende abas nem freia sites' },
      } satisfies Record<ResourceProfile, { name: string; hint: string }>,
      batterySaver: 'Economizar na bateria',
      batterySaverHint:
        'Com o notebook fora da tomada, o Equilíbrio passa a usar as regras do Economia. Na tomada, volta sozinho.',
      batterySavingNow: 'Na bateria agora: usando as regras do Economia.',
    },
    privacy: {
      title: 'Privacidade',
      thirdPartyCookies: 'Bloquear cookies de terceiros',
      thirdPartyCookiesHint: 'Alguns logins embutidos em outros sites podem deixar de funcionar.',
      spellcheck: 'Corrigir ortografia',
      spellcheckHint:
        'Sublinha palavras erradas nos campos de texto e sugere a correção no botão direito. Usa o corretor do próprio sistema: nada é baixado nem enviado.',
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
      system: 'DNS do sistema',
      systemHint:
        'O DNS configurado no computador, sem criptografia. Não envia nada a um servidor novo.',
      providerHint: 'Todos os nomes vão para este servidor, criptografados.',
      custom: 'Outro servidor',
      customHint: 'Um servidor de DNS sobre HTTPS que você confia.',
      template: 'Endereço do servidor',
      save: 'Salvar servidor',
      saved: 'DNS seguro salvo.',
      strictNote:
        'Com um servidor escolhido, o Glove não usa o DNS comum: se o servidor cair, as páginas não abrem. Janelas com proxy ou Tor continuam resolvendo os nomes pelo proxy.',
    },
    clearOnExit: {
      title: 'Limpar ao sair',
      enabled: 'Apagar cookies e dados dos sites ao fechar o Glove',
      enabledHint:
        'Só as janelas normais. Você sai das contas dos sites, menos dos que ficarem na lista abaixo. Histórico e favoritos ficam.',
      keepTitle: 'Sites mantidos',
      keepEmpty: 'Nenhum site mantido: tudo é apagado.',
      site: 'Site para manter',
      add: 'Manter site',
      remove: (site: string) => `Deixar de manter ${site}`,
      removeShort: 'Remover',
      savedOn: 'Os dados dos sites serão apagados ao fechar o Glove.',
      savedOff: 'Os dados dos sites ficam guardados ao fechar.',
      savedList: 'Lista de sites mantidos salva.',
    },
    forgottenSites: {
      title: 'Faxina de sites esquecidos',
      hint: 'Cookies, dados e cache de um site que você não abre há um tempo saem sozinhos, uma vez por dia. Ficam os sites mantidos acima, os dos favoritos e os das abas abertas.',
      choice: (days: number | null) => (days === null ? 'Nunca' : `Depois de ${String(days)} dias`),
      report: (sites: number) =>
        sites === 0
          ? 'Nenhum site esquecido foi limpo este mês.'
          : sites === 1
            ? '1 site esquecido foi limpo este mês.'
            : `${String(sites)} sites esquecidos foram limpos este mês.`,
    },
    video: {
      title: 'Vídeos',
      autoMiniPlayer: 'Modo mini automático',
      autoMiniPlayerHint:
        'Ao trocar de aba, minimizar ou ir para outro programa (um jogo, por exemplo) com um vídeo tocando, ele continua numa janelinha por cima de tudo, no canto da tela. Volta para a página quando você volta para o Glove e para a aba. O botão da barra e Ctrl+Shift+M abrem e fecham quando quiser.',
    },
    startup: {
      title: 'Ao abrir o Glove',
      restore: 'Reabrir as abas da última vez',
      restoreHint:
        'Só as abas das janelas normais, nunca as privadas. Elas carregam quando você as abre.',
      archiveIdle: 'Guardar as abas paradas',
      archiveIdleHint:
        'Ao abrir o Glove, as abas que você não abre há esse tempo vão para "Abas guardadas" (Ctrl+Shift+G) em vez de voltar para a barra. A aba da frente e as fixadas sempre voltam. Vale só com "Reabrir as abas da última vez" ligado.',
      archiveIdleChoice: (days: number | null) =>
        days === null ? 'Nunca' : `Paradas há ${String(days)} dias`,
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
      connections: 'O que o Glove enviou',
      connectionsHint: 'Cada pedido que o próprio navegador fez à rede, para você conferir.',
      trackers: 'Quem te segue',
      trackersHint: 'Os domínios que o bloqueador barrou em vários sites que você abriu na semana.',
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
    backup: {
      title: 'Backup',
      note: 'Favoritos, configurações (exceções por site, sites mantidos, permissões, proxy, DNS) e regras pessoais num arquivo .glove cifrado com a sua senha. Histórico e cookies ficam de fora.',
      password: 'Senha',
      confirmation: 'Repita a senha (para exportar)',
      hint: 'Pelo menos 8 caracteres. Guarde a senha: sem ela o backup não abre, e não há como recuperar.',
      mismatch: 'As duas senhas estão diferentes.',
      export: 'Exportar backup…',
      import: 'Importar backup…',
      busy: 'Cifrando…',
      exported: 'Backup salvo.',
      restored: (bookmarks: number, rules: number) =>
        `Backup restaurado: ${String(bookmarks)} favoritos e pastas em "Do backup", ${String(rules)} regras e listas. Reinicie o Glove para todas as configurações valerem.`,
    },
    sync: {
      title: 'Pasta de sincronização',
      note: 'Escolha uma pasta que você já sincroniza com o outro computador (Syncthing, OneDrive, Google Drive, pendrive). O Glove grava nela o mesmo arquivo cifrado do backup e junta os favoritos dos dois lados; configurações e regras vão inteiras. Nenhum servidor do Glove, nenhuma conta.',
      password: 'Senha do arquivo da pasta',
      hint: 'Use a mesma senha nos dois computadores. Ela fica guardada no cofre de senhas do sistema, não no Glove.',
      choose: 'Escolher pasta…',
      busy: 'Sincronizando…',
      now: 'Sincronizar agora',
      stop: 'Parar de sincronizar',
      folder: (folder: string) => `Pasta: ${folder}`,
      lastSync: (when: string) => `Última sincronização: ${when}.`,
      never: 'Ainda não sincronizou.',
      problems: {
        locked: 'O cofre de senhas do sistema não abriu a chave. Pare e escolha a pasta de novo.',
        'password-changed':
          'O arquivo da pasta foi cifrado com outra senha. Pare e escolha a pasta de novo com a senha nova.',
        unreadable: 'Não deu para ler a pasta. Confira se ela ainda existe.',
      } satisfies Record<SyncProblem, string>,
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
        screen: 'Tela',
      } satisfies Record<PermissionKind, string>,
      decision: { allow: 'permitida', block: 'bloqueada' },
      forget: (site: string, kind: string) => `Esquecer ${kind} de ${site}`,
      forgetShort: 'Esquecer',
    },
    diary: {
      title: 'Diário de permissões',
      note: 'Quando cada site usou a câmera, o microfone, a localização e as outras permissões nos últimos 30 dias. Fica só neste computador; janelas privadas e Tor não entram. Limpar o histórico apaga também o diário.',
      empty: 'Nenhum uso nos últimos 30 dias.',
      loading: 'Carregando…',
      inUse: (startedAt: number) => `em uso desde ${momentFormat.format(startedAt)}`,
      period: (startedAt: number, endedAt: number) =>
        `${momentFormat.format(startedAt)} até ${clockFormat.format(endedAt)} (${durationOf(endedAt - startedAt)})`,
    },
  },
} as const;
