import type { ConnectionOutcome, ConnectionPurpose } from '../../../contracts/connections';

/** Páginas que mostram o que o Glove e as páginas fizeram (FEAT-051 em diante). */
export const insights = {
  connections: {
    title: 'O que o Glove enviou',
    close: 'Fechar o que o Glove enviou',
    note: 'Todo pedido que o próprio navegador fez à rede desde que foi aberto. As páginas que você visita não entram aqui. Nada desta lista é gravado.',
    loading: 'Carregando…',
    empty: 'Nenhum pedido do navegador até agora.',
    unexpectedWarning: (count: number) =>
      count === 1
        ? 'Um pedido está fora da lista de pedidos permitidos (ADR-0005).'
        : `${String(count)} pedidos estão fora da lista de pedidos permitidos (ADR-0005).`,
    columns: { time: 'Hora', purpose: 'Motivo', destination: 'Destino', outcome: 'Resultado' },
    purpose: {
      'filter-lists': 'Listas de filtros',
      'custom-list': 'Lista que você adicionou',
      update: 'Atualização do Glove',
      tor: 'Rede Tor',
      unexpected: 'Fora da lista permitida',
    } satisfies Record<ConnectionPurpose, string>,
    outcome: {
      ok: 'Concluído',
      failed: 'Falhou',
      started: 'Conectou',
      stopped: 'Desconectou',
    } satisfies Record<ConnectionOutcome, string>,
    torDestination: 'Relays escolhidos pelo tor',
    standingTitle: 'Também pode falar com a rede',
    secureDns: (server: string) => `DNS seguro: cada nome de site vai para ${server}.`,
    systemDns: 'DNS do sistema: os nomes de sites vão para o DNS que o sistema já usa.',
    filterUpdates: (enabled: boolean) =>
      enabled
        ? 'Listas de filtros: atualizadas no máximo uma vez por dia.'
        : 'Listas de filtros: atualização automática desligada.',
    autoUpdate: (enabled: boolean) =>
      enabled
        ? 'Atualização do Glove: conferida 1 minuto depois de abrir e uma vez por dia, só no app instalado.'
        : 'Atualização do Glove: desligada.',
  },
  pageStatus: {
    cpuLimited: 'CPU limitada',
    cpuLimitedLabel: 'Este site usou CPU demais e ficou mais lento. Liberar o site',
    cpuLimitedHint:
      'Este site passou do limite de CPU por mais de 30 segundos e o Glove o deixou mais lento. Clique para liberar este site de vez.',
  },
  trackers: {
    title: 'Quem te segue',
    close: 'Fechar quem te segue',
    note: 'Domínios que o bloqueador barrou em mais de um site que você abriu nos últimos 7 dias. Fica só no seu computador, guarda só os domínios (nunca os endereços) e sai quando você limpa o histórico. Janelas privadas e Tor não entram.',
    privateNote:
      'Esta janela é privada: nada dela entra aqui. Você vê o que as janelas normais registraram.',
    loading: 'Carregando…',
    empty: 'Nenhum domínio barrado em mais de um site ainda.',
    listLabel: 'Domínios barrados, do que apareceu em mais sites ao que apareceu em menos',
    seenOn: (sites: number) => (sites === 1 ? 'em 1 site' : `em ${String(sites)} sites`),
    examples: (sites: readonly string[], total: number) =>
      total > sites.length
        ? `${sites.join(', ')} e mais ${String(total - sites.length)}`
        : sites.join(', '),
    receiptTitle: 'Recibo desta página: tentou falar com',
    open: 'Ver quem te segue entre sites',
  },
  fingerprinting: {
    title: 'Aprendidos pelo detector de fingerprinting',
    hint: 'Domínios de outros sites que o Glove pegou medindo o seu aparelho (canvas, placa de vídeo, áudio, fontes). Eles ficam bloqueados quando aparecem dentro de outro site. A lista só existe neste computador.',
    empty: 'Nenhum domínio aprendido ainda.',
    forget: (site: string) => `Deixar de bloquear ${site}`,
    forgetShort: 'Desfazer',
    detected: (sites: readonly string[]) =>
      `Fingerprinting: ${sites.join(', ')} mediu o seu aparelho nesta página. O Glove bloqueia a partir da próxima página.`,
  },
  formShield: {
    blocked: (sites: readonly string[]) =>
      `Escudo de formulário: a página tentou mandar o que você digitou para ${sites.join(', ')} antes de você enviar. O Glove barrou.`,
  },
  presenting: {
    maskedTab: 'Aba',
    pageTitle: 'Tela compartilhada',
    close: 'Fechar',
    pageNote:
      'Enquanto a tela é compartilhada, o histórico, os favoritos e as configurações ficam escondidos: eles mostram sites que você visitou.',
    stop: 'Parar de esconder',
  },
  vault: {
    chip: 'Cofre',
    chipLabel: 'Este site está em modo cofre. Sair do modo cofre',
    chipHint:
      'Modo cofre: esta página não fala com nenhum outro site, não entra no histórico e a janela não aparece em capturas de tela de outros programas. Clique para sair do modo cofre neste site.',
    toggleLabel: 'Modo cofre neste site',
    toggleDetail: 'Sem terceiros, sem histórico e sem captura de tela. A página recarrega.',
    listTitle: 'Sites em modo cofre',
    listHint:
      'Bancos, saúde e governo: a página só fala com o próprio site, fica fora do histórico e a janela não aparece em capturas de tela de outros programas.',
    empty: 'Nenhum site em modo cofre.',
    remove: (site: string) => `Tirar ${site} do modo cofre`,
    removeShort: 'Tirar',
  },
  scriptsOff: {
    chip: 'JS desligado',
    chipLabel: 'O JavaScript deste site está desligado. Ligar de novo',
    chipHint:
      'JavaScript desligado neste site: a página não roda script nenhum, o que poupa CPU e memória e corta muito rastreio. Se algo não funcionar, clique para ligar de novo.',
    toggleLabel: 'JavaScript neste site',
    toggleDetail:
      'Desligado, a página fica mais leve, mas alguns sites param de funcionar. Recarrega.',
    listTitle: 'Sites com JavaScript desligado',
    listHint:
      'Notícias, blogs e receitas costumam funcionar sem JavaScript. Nas janelas privadas a lista vale, mas só muda numa janela normal.',
    empty: 'Nenhum site com JavaScript desligado.',
    remove: (site: string) => `Ligar o JavaScript de ${site}`,
    removeShort: 'Ligar',
  },
  pageDiet: {
    chip: (trimmed: number) =>
      trimmed === 0
        ? 'Dieta'
        : `Dieta: ${String(trimmed)} ${trimmed === 1 ? 'item parado' : 'itens parados'}`,
    chipLabel:
      'Esta página passou de 3 MB e o Glove parou vídeos e fontes. Carregar tudo neste site',
    chipHint:
      'No perfil Economia, a página que passa de 3 MB deixa de baixar vídeo, áudio e fontes da web. Clique para liberar este site até fechar o Glove; a página recarrega.',
  },
  quarantine: {
    chip: 'Link de outro app',
    chipLabel: 'Este link veio de outro aplicativo e abriu em quarentena. Abrir normalmente',
    chipHint:
      'Links de e-mail e de chat abrem numa janela privada, sem as suas contas e sem deixar rastro. Clique para levar esta página para uma janela normal.',
    setting: 'Abrir links de outros aplicativos em quarentena',
    settingHint:
      'Links vindos de e-mail, chat ou PDF abrem numa janela privada, sem os cookies das suas contas. Um clique os leva para uma janela normal.',
  },
  networkCut: {
    chip: 'Rede cortada',
    chipLabel: 'A rede desta aba está cortada. Devolver a rede',
    chipHint:
      'Nenhum pedido novo sai desta página: ela não manda nada enquanto você lê. Clique, recarregue ou navegue para devolver a rede.',
    toggleLabel: 'Cortar a rede desta aba',
    toggleDetail: 'A página fica aberta, sem pedir nada à rede. Ctrl+Shift+X',
  },
  cpuBudget: {
    title: 'Sites liberados do limite de CPU',
    empty:
      'Nenhum site liberado. Sites que usam CPU demais por mais de 30 segundos ficam mais lentos.',
    limitAgain: (site: string) => `Limitar ${site} de novo`,
    limitAgainShort: 'Limitar de novo',
  },
  fossil: {
    label: 'Cópia da aba suspensa',
    notice: 'Aba suspensa para economizar memória. Este é o texto dela, para ler sem recarregar.',
    wake: 'Recarregar a página',
    readerLabel: 'Modo leitura',
    readerNotice: 'Modo leitura: só o texto do artigo. A página saiu da memória.',
    readerWake: 'Ver a página original',
  },
} as const;
