# FEAT-158 — Lista de páginas no Voltar e no Avançar

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/158-lista-voltar-avancar` |
| **Requisitos** | RF-NAV-47 |
| **Pilar principal** | Recursos (usabilidade) |
| **Fase do TODO** | Fase 18 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de novas funções (Claude) · 2026-12-13 |

## 1. Problema

Para voltar três ou quatro páginas (do quinto resultado de uma busca de volta à lista, de um artigo de volta ao índice), a pessoa precisa clicar em Voltar várias vezes, esperando cada página carregar, sem saber quantas faltam. Os botões Voltar e Avançar do Glove não fazem nada no clique direito nem ao segurar, o que qualquer outro navegador faz.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Lista de páginas no Voltar e no Avançar (clique direito ou segurar)** | **Escolhido.** Uso real: voltar várias páginas é parte de toda sessão de navegação; ajuda de fato: um gesto e um clique levam direto à página certa, pelo título, sem carregar as do meio; viável: o Chromium já guarda o histórico da aba, o menu nativo é montado só no clique, sem dependência e sem nada residente; não trivial: fluxo novo nos dois botões mais usados da barra, com IPC, regra de domínio e gesto de segurar. |
| Ctrl+J para abrir os downloads | Descartado: uma linha na tabela de atalhos, mudança mínima. |
| Abrir na janela Tor pelas sugestões da barra (TODO, P3) | Descartado: uso de nicho; o menu do botão direito do link e dos favoritos já cobre. |

Como verificar: abrir três páginas na mesma aba, clicar com o botão direito (ou segurar) em Voltar e escolher a primeira: a aba pula direto para ela.

## 2. Objetivo e fora de escopo

**Objetivo:** clique direito, tecla de menu ou segurar meio segundo nos botões Voltar e Avançar mostra as páginas para trás ou para a frente da aba ativa, pelo título; escolher uma pula direto para ela; "Mostrar todo o histórico" abre a página de histórico.

**Fora de escopo:**
- Ícone do site em cada item: o menu nativo pediria carregar ícones de cada página; o título basta para reconhecer.
- Clique do meio em Voltar/Avançar abrindo a página anterior em nova aba.
- Lista para abas suspensas que não estão na frente (a aba ativa sempre está acordada).

## 3. Histórias de usuário

- Como **quem navega por listas e resultados de busca**, quero **voltar várias páginas de uma vez escolhendo pelo título** para **não clicar em Voltar várias vezes nem carregar as páginas do meio**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Aba com as páginas um, dois, três (aberta a três) | Clique direito em Voltar | A lista mostra "Página dois", "Página um", da mais perto para a mais longe, e "Mostrar todo o histórico (Ctrl+H)" | unitário · E2E |
| CA-02 | Aba que voltou para a página um | Clique direito em Avançar | A lista mostra "Página dois", "Página três" | unitário · E2E |
| CA-03 | Lista aberta | Escolher uma página | A aba pula direto para ela (`goToOffset`), com a rede de volta se estava cortada | unitário · integração · E2E |
| CA-04 | Aba com 40 páginas para trás | Abrir a lista | No máximo 15 páginas | unitário |
| CA-05 | Página sem título, com título longo ou com `&` | Abrir a lista | Sem título mostra o site; título longo termina em "…"; `&` aparece como está no Windows | unitário |
| CA-06 | Lista aberta | Escolher "Mostrar todo o histórico" | A página de histórico abre | unitário · E2E |
| CA-07 | Aba com páginas para trás | Segurar o botão Voltar por meio segundo e soltar | A lista aparece e a aba não volta | E2E |
| CA-08 | Aba com páginas para trás | Clique rápido em Voltar | Volta uma página, como antes, sem lista | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Clique direito (ou tecla de menu / Shift+F10 com o botão focado) em Voltar ou Avançar, ou segurar o botão esquerdo por 500 ms.
2. A UI pede ao principal a lista (`tabs:show-history-menu`, com a direção). O principal lê o histórico da aba ativa, monta o menu nativo no ponto do clique e o descarta ao fechar.
3. Escolher uma página pula direto para ela; escolher "Mostrar todo o histórico" abre a página de histórico.

Botão desligado (sem páginas para aquele lado) não abre lista; sem páginas, nenhum menu aparece.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| A aba fechou entre o clique e o menu | Nada abre | Nada |
| Entrada IPC fora de `back`/`forward` | Nada abre (recusado pelo esquema) | Erro de validação do roteador, sem conteúdo |

**Acessibilidade:** os botões mantêm nome e foco; a tecla de menu (ou Shift+F10) no botão focado abre a lista; o menu nativo é navegável pelas setas. A dica dos botões diz "Segure ou use o botão direito para ver a lista", e a lista de atalhos das configurações explica o gesto (a busca acha por "voltar várias páginas").

**Textos:** `toolbar.backShortcut` e `toolbar.forwardShortcut` ganham a dica; `keyboardShortcuts.historyList` novo.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `page-menu/history-menu.ts` (novo) | Quais páginas, em que ordem, limite de 15 e rótulo (reusa o rótulo das abas fechadas) |
| `application` | `ports.ts`, `tab-page.ts`, `tab-manager.ts`, `browser-commands.ts` | `TabView.goToOffset/canGoToOffset/historyList`; `TabManager.goBy(offset)` substitui `goBack`/`goForward`; `activeHistory()` |
| `infrastructure` | `electron/history-menu.ts` (novo), `electron/tab-surface.ts` | Menu nativo; leitura de `navigationHistory` |
| `main/ipc` + `contracts` | `channels.ts`, `schemas.ts`, `glove-api.ts`, `preload`, `composition/page-menu.ts` | Canal `tabs:show-history-menu` |
| `ui` | `toolbar/HistoryButton.tsx` (novo), `Toolbar.tsx`, `BrowserChrome.tsx`, configurações → atalhos | Clique direito e segurar |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `tabs:show-history-menu` | `v.picklist(['back', 'forward'])` | `Result<void>` | entrada inválida |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. Lê o histórico de voltar e avançar que o Chromium já tem na memória da aba; na janela privada e na Tor, igual (some com a aba). |
| Expõe algo novo à página web ou à UI via IPC? | Só à UI da janela: um canal com a direção, validado por esquema; o remetente é a UI da janela (roteador). Títulos e endereços não vão à UI: o menu é nativo, no principal. A página web não vê nada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Nenhum em repouso: nada residente nem periódico; o cronômetro de segurar só existe com o botão apertado; o menu é montado no clique e descartado. Benchmark (`resources.spec.ts`, sem Playwright conectado) antes e depois: números no ruído (ver PR). |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-04, CA-05 | ordem, limite, rótulos | `src/main/domain/page-menu/history-menu.test.ts` |
| CA-03, CA-06 | template do menu e ações | `src/main/infrastructure/electron/history-menu.test.ts` |
| CA-03 | `goBy(-2)`, `activeHistory()`, rede de volta | `src/main/application/tab-manager.test.ts`, `tab-manager.network-cut.test.ts` |
| CA-01..03, CA-06..08 | fluxo real com o menu nativo guardado | `tests/e2e/history-list.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `historyMenuItems`
- [x] `application`: `goBy`, `activeHistory`, porta `TabView`
- [x] `infrastructure`: menu nativo e `navigationHistory`
- [x] `ui`: `HistoryButton`, dica e lista de atalhos
- [x] Testes dos critérios de aceite
- [x] Documentação (requisitos, TODO)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Menu nativo ou lista desenhada na UI? | nativo · React | Nativo, como os outros menus (FEAT-090, FEAT-144): títulos não passam pela UI, a página não fica coberta (FEAT-075) e nada fica montado. |
| 2 | Quantas páginas? | 15 · todas | 15, como nos outros navegadores; o resto está em "Mostrar todo o histórico". |
| 3 | `goBack`/`goForward` ou um `goBy(offset)`? | dois · um | Um `goBy`, para o Voltar, o Avançar e a lista passarem pelo mesmo caminho (rede de volta, FEAT-054). |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-13 | Criação e implementação (rotina de novas funções) |
