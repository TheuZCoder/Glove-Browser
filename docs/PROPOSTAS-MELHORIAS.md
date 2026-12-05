# Propostas de melhorias: desempenho, interface e novas funções

**Status:** Proposto · **Data:** 2026-11-28 · **Pedido:** "procure melhorias de performance e interface, além de novas features que poderiam agregar no browser" (Matheus)

Nada aqui está implementado. Cada item escolhido vira uma spec (`docs/spec/features/NNN-*.md` ou `docs/spec/bugs/BUG-NNN-*.md`, com o próximo número livre na `develop` na hora) e um PR para a `develop`, como sempre.

## Como a lista foi feita

1. Li a `develop` depois do PR #134: `TODO.md` até a Fase 15, `docs/IDEIAS-INEDITAS.md` (FEAT-051..062), as specs até a FEAT-083, os requisitos e o benchmark.
2. Tirei o que já existe ou já foi medido e descartado: GPC, silenciar aba, som só após clique, avisos de cookies, economia na bateria, sonda WebGL sob demanda, configurações em grupos, modo escuro, painel ao lado, restaurar sessão preguiçoso (só a aba da frente carrega), `--process-per-site`, `--optimize-for-size`, `--disable-renderer-backgrounding`, áudio no processo principal.
3. Procurei no código o que um navegador comum tem e o Glove não, e conferi cada lacuna no código (`grep`) e, quando dava, no Electron 45 real.
4. Cada item tem o custo estimado de RAM e CPU, porque a prioridade número um é a leveza. "Medido" quer dizer medido aqui; "estimado" é conta, e o número de verdade sai da spec com o benchmark antes e depois.

**Referências de custo (benchmark de 2026-11-27, Linux x64):** 1 aba 311 MB; cada página simples a mais custa ~13 MB; um site real pesado (YouTube, notícias) custa de 50 a 300 MB.

## Resumo

| # | Item | Tipo | Impacto | RAM / CPU | Esforço |
|---|---|---|---|---|---|
| 1 | Tela cheia do vídeo cobre só a área da página | Correção | Alto | 0 | P |
| 2 | Menu do botão direito (página, link, imagem, texto e aba) | Interface | Alto | 0 em repouso | M |
| 3 | Modo leitura que libera a página | Função + leveza | Alto | **negativo**: −13 MB a −300 MB por aba lida | M |
| 4 | Atalhos que faltam (Ctrl+Shift+R, F5, Ctrl+1..9, Esc, F11) | Correção | Médio | 0 | P |
| 5 | "Ir para a aba" na barra quando o site já está aberto | Interface + leveza | Médio | **negativo**: evita aba duplicada | P |
| 6 | Ícone do site nas abas, sugestões, histórico e favoritos | Interface | Alto | ~2 KB por aba | M |
| 7 | Fixar aba | Interface | Médio | 0 | P (com o 2) |
| 8 | Imprimir e salvar como PDF (Ctrl+P) | Função | Médio | 0 em repouso | P |
| 9 | Pular redirecionamentos de rastreio (`google.com/url?q=`...) | Privacidade + rapidez | Médio | 0; um pedido a menos por clique | P |
| 10 | Desligar JavaScript por site | Privacidade + leveza | Médio | **negativo** nos sites desligados | M |
| 11 | Esconder um elemento pelo botão direito | Interface | Médio | 0 (vira regra das listas pessoais) | P (com o 2) |
| 12 | Congelar abas de fundo antes de suspender | Leveza (CPU) | A medir | CPU de fundo → ~0 | M, começa por spike |
| 13 | Nova guia com "mais visitados" do histórico local | Interface | Baixo | 1 consulta ao abrir a guia | P |
| 14 | Nova guia sem `filter: blur(90px)` | Leveza (GPU) | Baixo | estimado −1 a −5 MB de GPU | P |
| 15 | Páginas internas carregadas sob demanda (`React.lazy`) | Leveza | Baixo | estimado −1 a −3 MB, partida um pouco menor | P |
| 16 | Corretor ortográfico do sistema no Windows | Função | Médio | estimado +1 a 3 MB quando ligado | P |

Esforço: P = um PR pequeno; M = um PR maior ou dois; G = exige pesquisa.

## Recomendação: começar por 1, 2 e 3

- **1 (tela cheia):** é um defeito que aparece em todo vídeo do YouTube em tela cheia, custa zero e é pequeno.
- **2 (botão direito):** é a maior lacuna de interface. Hoje o clique direito numa página **não faz nada** (não há ouvinte de `context-menu` em `src/`): não dá para abrir um link em outra aba, copiar o endereço de um link ou salvar uma imagem. Ele também abre caminho para o 7 (fixar) e o 11 (esconder elemento), que ficam baratos depois dele.
- **3 (modo leitura que libera a página):** junta função nova com a prioridade número um. O modo leitura comum gasta mais memória (página + leitor); o do Glove mostra o texto e **suspende a página**, então ler um artigo passa a custar quase nada.

Depois, na ordem: 4, 5, 6, 8, 9. Os itens 12 a 16 cabem nas rotinas diárias (ver "Sobreposição com as rotinas").

---

## 1. Tela cheia do vídeo cobre só a área da página (correção)

**O problema.** Ao pôr um vídeo em tela cheia, a janela vai para tela cheia, mas a página continua no mesmo retângulo, abaixo da barra de abas e de endereço. Conferido no Electron 45.5 com uma `WebContentsView` em `y = 80`: depois do `requestFullscreen()`, `isFullScreen()` é `true`, mas a vista continua em `{ y: 80, height: 620 }` e a página vê `innerHeight = 620`. O Glove não trata `enter-html-full-screen` nem `leave-html-full-screen` em lugar nenhum de `src/`.

**A proposta.** Nos dois eventos da aba ativa: esconder a UI (barra de abas e de endereço) e dar à vista a janela inteira; ao sair (Esc ou o botão do site), voltar ao layout normal. Trocar de aba ou abrir um painel sai da tela cheia. F11 (tela cheia do navegador, item 4) usa o mesmo caminho, mas mantém a barra disponível ao encostar o mouse no topo.

**Custo.** Zero de RAM; só um `setBounds` ao entrar e sair.

**Esforço.** P. Teste E2E com `requestFullscreen()` conferindo os limites da vista.

## 2. Menu do botão direito

**O problema.** O Electron não tem menu de contexto padrão e o Glove não criou um. Clique direito em link, imagem, texto ou campo não faz nada; também não há menu na aba.

**A proposta.** Ouvir `context-menu` de cada aba e montar um menu **nativo** (`Menu.buildFromTemplate(...).popup()`), feito na hora e descartado ao fechar. Uma função pura decide os itens a partir de `params` (tem link? imagem? seleção? campo editável?), com teste unitário; o adaptador do Electron só desenha.

- **Link:** abrir em nova aba (em segundo plano), abrir em janela privada, copiar endereço **já sem parâmetros de rastreio** (reusa `tracking-params.ts`).
- **Imagem:** abrir em nova aba, salvar imagem como (passa pelo gerenciador de downloads), copiar imagem, copiar endereço da imagem.
- **Texto selecionado:** copiar, pesquisar "…" no buscador escolhido.
- **Campo editável:** desfazer, recortar, copiar, colar, selecionar tudo.
- **Página:** voltar, avançar, recarregar, salvar como, imprimir (item 8).
- **Aba (na barra de abas, menu feito pela UI ou nativo):** recarregar, duplicar, fixar (item 7), silenciar, cortar a rede, fechar, fechar as outras, fechar as da direita, reabrir aba fechada.

Também corrige um detalhe: hoje Ctrl+clique e clique do meio passam pelo `setWindowOpenHandler`, que ignora o `disposition` (`background-tab`); a aba nova deveria abrir em segundo plano, como nos outros navegadores.

**Custo.** Zero em repouso: o menu nativo não vive no renderer da UI e só existe enquanto está aberto.

**Esforço.** M. Pode ir em dois PRs (página/link/imagem, depois a aba).

## 3. Modo leitura que libera a página

**O problema.** Ler um artigo custa a página inteira: anúncios que escaparam, vídeos, scripts, 50 a 300 MB num site de notícias. O modo leitura foi adiado na Fase 13 por pedir a dependência Readability.

**A proposta.** Um botão na barra de endereço (e Ctrl+Alt+R) que:

1. lê o artigo num mundo isolado, como a aba fóssil já faz (`page-fossil.ts`): título, autor quando houver, e os blocos de `<article>`/`<main>` (ou o maior bloco de texto) como títulos, parágrafos, listas, citações e links;
2. **suspende a página** (o processo dela sai da memória);
3. mostra o texto na UI, com a fonte, o tamanho e o tema do Glove (claro/escuro). "Ver página original" recarrega.

Sem dependência nova: uma heurística própria e pequena, com testes de unidade em HTML de exemplo. Se depois a qualidade não bastar, aí sim avaliar a Readability (Apache-2.0, ~90 KB), carregada só ao clicar.

**Custo.** Negativo: a aba lida passa a custar o texto (dezenas de KB) em vez do processo da página. Medir na spec com uma página de teste pesada e com 3 sites reais.

**Esforço.** M. Reusa a suspensão (FEAT-007) e a aba fóssil (FEAT-052).

## 4. Atalhos que faltam (correção)

Conferido em `src/main/domain/shortcuts.ts`:

- **Ctrl+Shift+R** (recarregar sem cache) está no RF-NAV-03, mas não existe: como o mapa exige Shift exato, Ctrl+Shift+R não casa com nada.
- **F5** e **Ctrl+F5** (recarregar), **Ctrl+1..8** (ir para a aba N) e **Ctrl+9** (última aba), **Esc** (parar o carregamento), **F11** (tela cheia, com o item 1), **Alt+Home** (página inicial), **Ctrl+Shift+Delete** (limpar dados de navegação).

**Custo.** Zero. **Esforço.** P, com teste do mapa.

## 5. "Ir para a aba" quando o site já está aberto

**O problema.** Com 30 abas, é comum abrir de novo um site que já está numa aba (suspensa ou não). Cada duplicata custa de 13 a 300 MB.

**A proposta.** Na lista de sugestões da barra de endereço, um item "Ir para a aba" no topo quando o endereço digitado (ou a sugestão do histórico) casa com uma aba aberta na mesma janela. Enter vai para a aba em vez de abrir outra. A janela privada só vê as próprias abas.

**Custo.** Negativo: evita abas duplicadas. A busca é sobre no máximo 30 abas, na hora de sugerir, sem índice novo.

**Esforço.** P. Encaixa em `address-suggestions.ts`.

## 6. Ícone do site nas abas, sugestões, histórico e favoritos

**O problema.** Toda aba mostra o mesmo globo (`TabItem.tsx`); com muitas abas, só o título distingue os sites. Histórico, favoritos e sugestões também não têm ícone.

**A proposta.** Ouvir `page-favicon-updated` e baixar o ícone **pela sessão da própria aba** (a página já o pediu, então quase sempre vem do cache, e nunca sai pela sessão da UI). Reduzir para 32×32 e guardar como `data:` pequeno:

- abas: só na memória, junto do estado da aba;
- histórico e favoritos: numa tabela pequena no SQLite, por site, só na janela normal (nunca na privada ou Tor) e apagada junto com o histórico;
- ícone maior que 64 KB ou que não é imagem: ignora e fica o globo.

Precisa de cuidado com o ADR-0005: nenhum pedido novo a terceiros (o pedido é o mesmo que a página já fez) e nada na janela Tor fora do proxy.

**Custo.** ~2 KB por aba na memória e no estado enviado à UI (o envio já é agrupado). CPU: um redimensionamento por site.

**Esforço.** M.

## 7. Fixar aba

**O problema.** O RF-RES-02 já diz que abas "fixadas" nunca são suspensas, mas não há como fixar uma aba. Foi adiado na Fase 13.

**A proposta.** No menu da aba (item 2): fixar. A aba fixada fica à esquerda, só com o ícone (item 6), não fecha com Ctrl+W por engano (pede um segundo Ctrl+W) e volta fixada ao restaurar a sessão. Não suspende sozinha.

**Custo.** Zero. A exceção de suspensão aumenta a RAM só nas abas que o usuário fixar, que é a escolha dele.

**Esforço.** P depois do 2.

## 8. Imprimir e salvar como PDF

**O problema.** Não há Ctrl+P nem "salvar como PDF" (`print` e `printToPDF` não aparecem em `src/`).

**A proposta.** Ctrl+P chama `webContents.print()` com o diálogo do sistema, que já tem "Salvar como PDF" no Windows e no Linux. "Salvar página como" (Ctrl+S) grava HTML pelo gerenciador de downloads.

**Custo.** Zero em repouso. **Esforço.** P.

## 9. Pular redirecionamentos de rastreio

**O problema.** Links de buscadores e redes sociais passam por uma página de redirecionamento que registra o clique: `google.com/url?q=`, `l.facebook.com/l.php?u=`, `l.instagram.com/?u=`, `out.reddit.com/...?url=`, `www.youtube.com/redirect?q=`, `steamcommunity.com/linkfilter/?url=`. O `tracking-params.ts` tira `utm_*` e afins, mas não pula esses saltos.

**A proposta.** Uma tabela pequena (domínio + caminho + nome do parâmetro). Ao navegar para um desses endereços, o Glove vai direto ao destino, se o destino for `http(s)`. Função pura com testes, chamada no mesmo ponto da remoção de parâmetros. Desligável junto com ela.

**Custo.** Zero: um teste de URL por navegação. O clique fica mais rápido (um pedido a menos) e o site de origem não sabe o que foi clicado.

**Esforço.** P.

## 10. Desligar JavaScript por site

**O problema.** Muitos sites de texto (notícias, blogs, receitas) funcionam sem JavaScript, e é o JavaScript que gasta CPU e memória e que rastreia.

**A proposta.** No painel de proteção, "JavaScript neste site: ligado/desligado", guardado como as exceções do bloqueador (nunca na janela privada). Com ele desligado, a resposta do documento ganha `Content-Security-Policy: script-src 'none'` (cabeçalho, para pegar também o script embutido) e o `RequestGate` recusa pedidos do tipo `script`. A barra mostra um selo "JS desligado".

**Custo.** Negativo nos sites desligados; uma consulta num `Set` por pedido nos outros.

**Esforço.** M (cabeçalho + gate + painel + lista nas configurações).

## 11. Esconder um elemento pelo botão direito

**O problema.** Foi adiado na Fase 13 por pedir um seletor visual próprio.

**A proposta.** Com o item 2 pronto, fica simples: "Esconder este elemento" no menu da página. O Glove monta um seletor CSS para o elemento clicado (id, ou classes estáveis com o caminho mais curto), mostra a regra `site##seletor` para o usuário confirmar e grava nas listas pessoais (FEAT-032), que já aplicam regras cosméticas.

**Custo.** Zero: é mais uma regra no motor que já está carregado.

**Esforço.** P depois do 2.

## 12. Congelar abas de fundo antes de suspender (spike)

**O problema.** Entre ir para o fundo e ser suspensa (30 min no Equilíbrio), uma aba de site real continua rodando timers, anúncios e pedidos. A rotina de 2026-11-28 mediu 1 despertar por segundo por aba de fundo, mas com a página de teste, que não tem temporizador; site real acorda muito mais.

**A proposta.** Depois de 5 min no fundo, congelar a página pelo ciclo de vida do Chromium (`Page.setWebLifecycleState { state: 'frozen' }`, pelo `webContents.debugger`): o JavaScript para, a página fica na memória e volta na hora ao ser aberta, sem recarregar. As mesmas exceções da suspensão (som, chamada, formulário editado, fixada).

Já foi medido que o congelamento **não reduz RAM** (análise de 2026-11-27). O spike mede só **CPU e despertares** com 10 abas de sites reais, e o custo de anexar o `debugger` em cada aba. Se não pagar, fica registrado como descartado em `docs/benchmarks/README.md`.

**Custo.** Esperado: CPU das abas de fundo perto de zero entre 5 e 30 min. A medir.

**Esforço.** M, começa por spike.

## 13. Nova guia com "mais visitados" do histórico local

**O problema.** Os atalhos da nova guia são fixos (GitHub, YouTube, Wikipedia, Reddit, em `quick-links.ts`).

**A proposta.** Mostrar até 8 sites mais visitados nos últimos 30 dias, de uma consulta ao histórico local ao abrir a guia; cada um com "remover". Sem histórico (primeiro uso, ou histórico desligado), ficam os atalhos fixos. Nunca na janela privada. Com o item 6, cada atalho ganha o ícone do site.

**Custo.** Uma consulta SQLite ao abrir a nova guia; nada residente.

**Esforço.** P.

## 14. Nova guia sem `filter: blur(90px)`

**O problema.** O TODO tem aberto desde a Fase 1: "Medir o custo de GPU dos efeitos blur da nova guia". A nova guia desenha duas camadas grandes com `filter: blur(90px)` (`new-tab.css`), refeitas a cada redimensionamento.

**A proposta.** Trocar pelas mesmas manchas em `radial-gradient` (o fundo já usa um), com a mesma aparência. Medir GPU e memória da nova guia antes e depois.

**Custo.** Estimado −1 a −5 MB de GPU e menos trabalho ao redimensionar. Se não mudar nada medido, fecha o item do TODO como "medido, sem custo".

**Esforço.** P.

## 15. Páginas internas carregadas sob demanda

**O problema.** A UI carrega num pacote só (~350 KB) as configurações, histórico, favoritos, gerenciador de tarefas, conexões e rastreadores, que a maioria das sessões nunca abre.

**A proposta.** `React.lazy` + `import()` para cada página interna; o Vite gera um arquivo por página, servido por `glove://` como hoje.

**Custo.** Estimado −1 a −3 MB no renderer da UI e alguns milissegundos a menos na partida. Já está na lista de "ideias não tentadas" da rotina de RAM e CPU.

**Resultado (2026-11-28).** Medido e descartado: as páginas internas são só 50 KB do pacote, e a diferença ficou no ruído (−0,4 MB, partida igual). Detalhes em `docs/benchmarks/README.md`.

**Esforço.** P.

## 16. Corretor ortográfico do sistema no Windows

**O problema.** O corretor está desligado em toda aba porque, no Linux, o Chromium baixa dicionários de um servidor do Google (RF-PRV-08).

**A proposta.** No Windows (e no macOS, quando houver), o Electron usa o corretor do próprio sistema, sem baixar nada. Uma opção "Corrigir ortografia" nas configurações, desligada por padrão, só nesses sistemas; no Linux continua fora. O teste de privacidade (FEAT-039) confirma que nada sai.

**Custo.** Estimado +1 a 3 MB por processo de página quando ligado; zero quando desligado.

**Esforço.** P.

---

## Sobreposição com as rotinas diárias

As três rotinas (RAM/CPU às 8:47, aparência às 14:07, novas funções às 18:43) escolhem uma melhoria pequena por dia. Para não haver dois PRs da mesma coisa:

- os itens **12, 14 e 15** combinam com a rotina de RAM e CPU (o 15 já está na lista dela);
- o **13** e o **14** também cabem na de aparência;
- o que o Matheus escolher desta lista sai das rotinas, e as rotinas conferem este arquivo antes de escolher.

## Ficaram de fora

- **Grupos de abas e abas verticais:** úteis, mas é muita interface para o ganho; reavaliar depois do 2 e do 7.
- **Contêineres por site (como o Firefox):** cada contêiner é uma sessão a mais, com custo de memória; a janela privada e o modo cofre já cobrem boa parte.
- **Gerenciador de senhas:** grande e sensível (criptografia, cofre do sistema); merece uma decisão própria antes de virar proposta.
- **Visualizador de PDF:** não consegui confirmar no contêiner se o leitor de PDF embutido do Electron abre nas abas do Glove; vale um teste rápido no Windows antes de propor algo.
