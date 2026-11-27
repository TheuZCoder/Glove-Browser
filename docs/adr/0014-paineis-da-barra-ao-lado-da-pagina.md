# ADR-0014 — Painéis da barra ao lado da página, não sobre uma foto dela

**Status:** Proposto
**Data:** 2026-11-27
**Decisão relacionada:** BUG-001, FEAT-066
**Requisitos afetados:** RF-NAV-13, RNF-PERF-02

## Contexto
O Electron desenha a `WebContentsView` da aba sempre por cima da UI React. A correção do BUG-001 tira a página da janela enquanto um painel está aberto e desenha uma foto dela por baixo. Funciona, mas um vídeo "congela" enquanto o painel da barra está aberto. A prioridade do projeto é gastar o mínimo de RAM e CPU, sem enfraquecer o isolamento.

## Opções consideradas
1. **Painel numa `WebContentsView` própria, por cima da página** — a página fica viva atrás do painel, como num navegador comum. Contras: mais um documento da UI (e, fora do mesmo processo, mais um processo de renderização, ~30 MB), estado dos painéis duplicado entre duas UIs e mais uma superfície IPC a validar. Criar sob demanda evita o custo parado, mas cada abertura pagaria a subida da view.
2. **Foto atualizada várias vezes por segundo** — mantém o visual de hoje. Contras: capturar e codificar JPEG em tela cheia continuamente custa CPU o tempo todo em que o painel fica aberto, e ainda parece travado a poucos quadros por segundo.
3. **A página encolhe e o painel fica numa faixa ao lado** — a página nunca sai da janela; muda só a largura da view. Contras: a página refaz o layout ao abrir e ao fechar (ela "estreita"), e o painel não fica "por cima" da página.

## Decisão
Opção 3 para os painéis da barra (Proteção, Downloads, Pop-ups bloqueados): faixa de `SIDE_PANEL_WIDTH` (336 px) à direita, só a view na janela é redimensionada. O que precisa cobrir a página (diálogos, sugestões, páginas internas) continua com a regra do BUG-001.

## Consequências
- Nenhum processo novo; abrir um painel da barra deixa de capturar a página.
- O canal `ui:set-overlay` passa a receber `{ cover, beside }`; a UI decide de que tipo é cada motivo (`overlayOf`).
- Clicar na página com o painel aberto não o fecha: os cliques vão para outro processo.
- Um painel novo da barra deve usar a classe `protection-popover` e um motivo da lista `BESIDE_REASONS`; um que precise cobrir a página continua usando a foto.
- Se um dia os diálogos também deixarem de cobrir a página, a opção natural é a mesma ideia na vertical (empurrar a página para baixo), decidida à parte.
