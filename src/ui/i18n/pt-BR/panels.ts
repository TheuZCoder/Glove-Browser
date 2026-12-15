import type { DownloadStateName } from '../../../contracts/downloads';
import type { PermissionKind } from '../../../contracts/permissions';

/** Os aplicativos conhecidos, pelo esquema do endereço (FEAT-012). */
const APP_NAMES: Partial<Record<string, string>> = {
  mailto: 'o seu aplicativo de e-mail',
  tel: 'o aplicativo de telefone',
  sms: 'o aplicativo de mensagens',
  callto: 'o aplicativo de chamadas',
  magnet: 'o seu aplicativo de torrent',
  webcal: 'o seu calendário',
};

/** Os painéis e pedidos da barra: downloads, pop-ups, proteção e permissões. */
export const panels = {
  tabSearch: {
    title: 'Buscar nas abas',
    subtitle:
      'As abas desta janela, inclusive as suspensas. Enter vai para a aba; Delete fecha a escolhida.',
    button: 'Buscar nas abas (Ctrl+Shift+A)',
    close: 'Fechar a busca nas abas',
    input: 'Título ou endereço da aba',
    results: 'Abas encontradas',
    none: 'Nenhuma aba com esse texto.',
    found: (count: number) =>
      count === 0
        ? 'Nenhuma aba encontrada'
        : count === 1
          ? '1 aba encontrada'
          : `${String(count)} abas encontradas`,
    closeTab: (title: string) => `Fechar a aba ${title}`,
    suspended: 'suspensa',
  },
  downloads: {
    title: 'Downloads',
    buttonTitle: 'Downloads (Ctrl+J)',
    empty:
      'Nenhum download nesta sessão. O que você baixar aparece aqui, com o progresso e o botão para mostrar o arquivo na pasta.',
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
    retry: (name: string) => `Baixar ${name} de novo`,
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
      (Object.hasOwn(APP_NAMES, scheme) ? APP_NAMES[scheme] : undefined) ??
      `um aplicativo (${scheme}:)`,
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
      screen: 'Ver a sua tela',
    } satisfies Record<PermissionKind, string>,
    allow: 'Permitir desta vez',
    allowAlways: 'Sempre neste site',
    block: 'Bloquear',
    privateNote: 'Janela privada: a sua escolha não é guardada.',
  },
  screenShare: {
    title: (site: string) => `${site} quer ver a sua tela`,
    note: 'Escolha o que mostrar. O modo tela compartilhada liga junto e esconde as outras abas e o histórico.',
    loading: 'Procurando telas e janelas…',
    empty: 'Nenhuma tela ou janela encontrada.',
    screens: 'Telas',
    windows: 'Janelas',
    audio: 'Compartilhar também o som do computador',
    share: 'Compartilhar',
    cancel: 'Cancelar',
  },
} as const;
