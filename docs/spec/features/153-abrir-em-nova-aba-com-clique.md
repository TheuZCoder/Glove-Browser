# FEAT-153 — Abrir em nova aba com Ctrl+clique e clique do meio nas listas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/153-abrir-em-nova-aba-com-clique` |
| **Requisitos** | RF-NAV-45, RNF-A11Y-01 |
| **Pilar principal** | Recursos (usabilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de interface e acessibilidade, a pedido do Matheus · 2026-12-11 |

## 1. Problema

Nos favoritos, no histórico e nos sites da nova guia, o único jeito de abrir um endereço numa aba nova é o botão direito → "Abrir link em nova aba" (FEAT-141). O gesto que todo mundo já usa em qualquer navegador, clique do meio ou Ctrl+clique, não faz nada (clique do meio) ou faz o contrário do esperado (Ctrl+clique troca a página da aba atual e fecha a lista). Quem quer abrir três entradas do histórico precisa reabrir o histórico três vezes ou passar pelo menu três vezes.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Ctrl+clique e clique do meio abrem em nova aba nas listas** | **Escolhido.** Uso real: abrir vários favoritos ou entradas do histórico em abas é rotina, e o clique do meio é hábito de qualquer navegador. Ajuda de fato: abrir várias entradas sem sair da lista, com um clique cada em vez de dois mais menu; verificar dando clique do meio em duas entradas do histórico (aparecem duas abas e o histórico continua aberto). Viável: um canal IPC que usa o `openInBackground` que já existe, sem dependência nem nada residente. Não trivial: tira cliques de um fluxo comum e corrige o Ctrl+clique, que hoje fecha a lista. |
| "Apagar histórico" com período (última hora, hoje) na página do histórico | Descartado: Configurações → "Limpar dados de navegação" já apaga por período e por site; repetir na página seria duplicar uma função que existe. |
| Tirar um download da lista ou abrir o arquivo com um clique | Descartado: abrir com um clique já foi recusado por segurança (FEAT-016, decisão 1); tirar um item só é raro, "Limpar" já tira os terminados. |

## 2. Objetivo e fora de escopo

**Objetivo:**
- Nos favoritos, no histórico, nos mais visitados e nos atalhos fixos da nova guia: clique do meio, Ctrl+clique (Cmd+clique no macOS) e Ctrl+Enter no item focado abrem o endereço numa aba nova, de fundo, como o "Abrir link em nova aba" do menu.
- A lista (ou a nova guia) continua aberta, e a aba ativa não muda: dá para abrir várias em seguida.
- O clique normal continua como antes: abre na aba atual e fecha a lista.
- A seção "Atalhos do teclado" das configurações conta o gesto, e a busca acha por "clique do meio" e "nova aba".

**Fora de escopo:**
- Ctrl+clique numa pasta dos favoritos abrir todos os favoritos dela (mais um fluxo, com limite de abas a decidir).
- Shift+clique abrir em janela nova (o menu do botão direito já oferece privada e Tor).
- Sugestões da barra de endereço e abas guardadas (as abas guardadas já abrem o grupo em abas).

## 3. Histórias de usuário

- Como **quem procura algo no histórico**, quero **abrir várias entradas com o clique do meio** para **comparar as páginas sem reabrir o histórico a cada uma**.
- Como **quem usa o teclado**, quero **Ctrl+Enter no favorito focado** para **abrir em nova aba sem o mouse e sem o menu**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Histórico aberto | Clique do meio ou Ctrl+clique numa entrada | Uma aba nova de fundo com o endereço; o histórico continua aberto e a aba ativa é a mesma | Unitário + E2E |
| CA-02 | Histórico aberto | Clique normal numa entrada | Abre na aba atual e o histórico fecha, como antes | Unitário + E2E |
| CA-03 | Botão direito numa entrada | — | Continua abrindo o menu do link (FEAT-141), sem abrir aba | Unitário |
| CA-04 | Favoritos abertos, favorito focado | Ctrl+Enter ou clique do meio | Abre em nova aba e os favoritos continuam abertos | Unitário + E2E |
| CA-05 | Nova guia com os mais visitados | Clique do meio num site | Abre em nova aba; a nova guia continua a aba ativa | E2E |
| CA-06 | Janela no limite de abas | Clique do meio | O aviso de limite de abas aparece, como nos outros comandos | Manual (mesmo caminho de erro do menu da aba) |

## 5. Comportamento e interface

**Fluxo principal**
1. A pessoa dá clique do meio (ou Ctrl+clique, ou Ctrl+Enter) numa entrada.
2. A UI pede ao principal `tabs:open-in-background` com o endereço.
3. O principal abre a aba de fundo com o mesmo caminho do menu do link: parâmetros de rastreio tirados, HTTPS por padrão, a página só carrega quando a pessoa vai à aba (FEAT-102).

O clique do meio não liga a rolagem automática do Chromium (o `mousedown` do botão do meio é cancelado só nesses botões).

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Limite de abas atingido | O aviso de erro da UI ("Limite de N abas atingido.") | Nada além do que o roteador IPC já registra |
| Endereço longo demais ou inválido | Nada abre (entrada recusada pelo esquema) | Rejeição de entrada do roteador, sem o endereço |

**Acessibilidade:** Ctrl+Enter é lido à parte, porque o Chromium não leva o Ctrl do Enter para o clique que simula num botão. Ordem de Tab e nomes acessíveis não mudam.

**Textos:** `t.settings.keyboardShortcuts.newTabClick` e palavras-chave da busca ("clique do meio", "mouse", "nova aba").

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `channels.ts`, `schemas.ts`, `glove-api.ts` | Canal `tabs:open-in-background`, entrada com o mesmo esquema de endereço de `tabs:open` |
| `main/composition` | `window-handlers.ts` | `backgroundTabHandlers`: pop-up bloqueado e o canal novo, na janela que pediu |
| `preload` | `index.ts` | `tabs.openInBackground` |
| `ui` | `shared/new-tab-click.ts` (novo) | `wantsNewTab`, `linkClickHandlers` (clique, clique do meio, Ctrl+Enter), `useOpenInNewTab` |
| `ui` | `HistoryPage.tsx`, `BookmarkRow.tsx`, `BookmarksPage.tsx`, `NewTabPage.tsx`, `TopSites.tsx`, `KeyboardShortcutsSection.tsx` | Usar os tratadores e contar o gesto |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `tabs:open-in-background` | `string` até `MAX_ADDRESS_LENGTH` | `Result<void, GloveError>` | `TAB_LIMIT_REACHED`, `INVALID_INPUT` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. A aba de fundo só carrega quando a pessoa vai a ela (FEAT-102). |
| Grava algo em disco? | Não. |
| Expõe algo novo à UI via IPC? | Um canal só da UI do Glove (o roteador confere o remetente), com o mesmo esquema e o mesmo resolvedor de endereço de `tabs:open` e do menu do link: nada que a UI já não pudesse abrir. A página web não alcança o canal. |
| Permissão sensível? | Não. |
| Impacto de memória/CPU | Nenhum residente ou periódico: tratadores de evento nos botões que já existem. JavaScript da UI 396,0 → 396,9 kB sem compressão (+0,9 kB). A aba aberta é a mesma do menu do link e não carrega até ser escolhida. Não medido com o benchmark porque não muda abas, páginas nem o principal em repouso. |
| Algo vai para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-04 | Unitário | `src/ui/shared/new-tab-click.test.ts` |
| CA-01, CA-02, CA-04, CA-05 | E2E | `tests/e2e/new-tab-click.spec.ts` |
| Canal registrado | Unitário existente | `src/main/ipc/router.test.ts`, `src/contracts/schemas.test.ts` |

## 9. Tarefas

- [x] Spec com "Por que vale a pena"
- [x] `contracts` + `main` + `preload`: canal `tabs:open-in-background`
- [x] `ui`: tratadores em histórico, favoritos e nova guia; texto na lista de atalhos
- [x] Testes dos critérios de aceite
- [x] Requisito RF-NAV-45 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Aba nova na frente ou de fundo | Frente · fundo | Fundo, como em todo navegador e como o menu do link: o objetivo é abrir várias sem sair da lista |
| 2 | Onde contar o gesto | Dica em cada página · lista dos atalhos | Lista dos atalhos (achada pela busca): as páginas já têm uma nota no topo e é o lugar onde se procura "como abrir em nova aba" |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] No Windows: clique do meio no histórico não liga a rolagem automática; Ctrl+clique num favorito abre em nova aba
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-11 | Criação e implementação |
