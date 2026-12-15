import type { ShortcutGroupId, ShortcutLabelId } from '../../features/settings/keyboard-shortcuts';

/** O que cada atalho faz, como aparece na lista das configurações (FEAT-146). */
const labels = {
  'open-tab': 'Nova aba',
  'close-active-tab': 'Fechar a aba',
  'reopen-closed-tab': 'Reabrir a aba ou a janela que você fechou',
  'next-tab': 'Ir para a próxima aba',
  'previous-tab': 'Ir para a aba anterior',
  'select-tab-range': 'Ir para a aba 1 a 8',
  'select-last-tab': 'Ir para a última aba',
  'move-tab-left': 'Mover a aba para a esquerda',
  'move-tab-right': 'Mover a aba para a direita',
  'open-tab-search': 'Buscar nas abas abertas',
  'save-tabs': 'Guardar as abas da janela',
  'toggle-mute': 'Silenciar ou devolver o som da aba',
  'toggle-network-cut': 'Cortar ou devolver a rede da aba',
  'focus-address': 'Ir para a barra de endereço',
  'go-back': 'Voltar',
  'go-forward': 'Avançar',
  reload: 'Atualizar a página',
  'reload-ignoring-cache': 'Atualizar sem o cache',
  'stop-loading': 'Parar o carregamento',
  'find-in-page': 'Buscar na página',
  'toggle-bookmark': 'Favoritar a página ou tirar dos favoritos',
  'zoom-in': 'Aumentar o zoom',
  'zoom-out': 'Diminuir o zoom',
  'zoom-reset': 'Voltar o zoom para 100%',
  'open-reader': 'Modo leitura',
  'print-page': 'Imprimir ou salvar como PDF',
  'save-page': 'Salvar a página',
  'capture-page': 'Capturar a parte visível da página',
  'open-window': 'Nova janela',
  'open-private-window': 'Nova janela privada',
  'open-history': 'Histórico',
  'open-bookmarks': 'Favoritos',
  'open-downloads': 'Downloads',
  'open-clear-data': 'Limpar dados de navegação',
  'toggle-bookmarks-bar': 'Mostrar ou esconder a barra de favoritos',
  'open-task-manager': 'Gerenciador de tarefas',
  'toggle-mini-player': 'Modo mini do vídeo',
  'toggle-presenting': 'Modo tela compartilhada',
  'toggle-game-mode': 'Modo jogo',
  'toggle-fullscreen': 'Tela cheia',
} satisfies Record<ShortcutLabelId, string>;

export const keyboardShortcuts = {
  title: 'Atalhos do teclado',
  hint: 'Funcionam em qualquer aba, com o foco na página ou na barra do Glove.',
  groups: {
    tabs: 'Abas',
    navigation: 'Navegação',
    page: 'Página',
    windows: 'Janelas e painéis',
  } satisfies Record<ShortcutGroupId, string>,
  labels,
  /** Entre duas teclas que fazem a mesma coisa. */
  or: 'ou',
  /** Entre a primeira e a última tecla de uma sequência ("Ctrl+1 a Ctrl+8"). */
  through: 'a',
  /** FEAT-153: não é atalho de teclado, mas é aqui que se procura como abrir em nova aba. */
  newTabClick:
    'Nos favoritos, no histórico e nos sites da nova guia, Ctrl+clique ou clique do meio abre em nova aba sem sair da lista.',
  /** FEAT-154: o completar da barra tem teclas próprias, que ninguém adivinha sozinho. */
  addressCompletion:
    'Na barra de endereço, o domínio de um site já visitado se completa enquanto você digita: Enter abre, seta para a direita aceita e continua digitando, Backspace apaga o completado para pesquisar só o que digitou.',
  /** FEAT-158: a lista do Voltar e do Avançar não tem tecla própria; aqui ela se acha. */
  historyList:
    'Para voltar ou avançar várias páginas de uma vez, segure o botão Voltar ou Avançar, ou clique nele com o botão direito, e escolha a página na lista.',
};

/** A busca das configurações acha a lista por qualquer ação: "zoom", "modo mini", "imprimir". */
export const keyboardShortcutsKeywords = `atalhos teclado teclas ctrl alt shift clique do meio mouse nova aba completar endereço barra voltar avançar várias páginas lista ${Object.values(
  labels,
).join(' ')}`;
