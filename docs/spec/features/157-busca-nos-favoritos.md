# FEAT-157 — Busca nos favoritos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/157-busca-nos-favoritos` |
| **Requisitos** | RF-DAT-14, RNF-A11Y-02 |
| **Pilar principal** | Recursos (usabilidade) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de interface (Claude) · 2026-12-13 |

## 1. Problema

A página de favoritos mostra uma pasta por vez e não tem busca. Quem tem favoritos em pastas (ou importou centenas de outro navegador, FEAT-036) precisa abrir pasta por pasta para achar um favorito e renomear, mover ou apagar. O histórico já tem busca; os favoritos não.

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Busca nos favoritos, em todas as pastas** | **Escolhido.** Uso real (gerenciar favoritos é rotina, ainda mais depois de importar de outro navegador); ajuda de fato: digitar "gatos" mostra o favorito e a pasta onde ele mora, sem abrir pasta por pasta, e dá para mover, renomear ou apagar dali; viável: só UI, filtra a árvore que a página já lê, sem IPC nem dependência; não trivial: muda o fluxo de achar e organizar. |
| Endereço completo no balão da aba (hoje só o título) | Descartado: ajuste cosmético pequeno; o endereço já aparece na barra ao trocar de aba. |
| Aviso de lista vazia na lista de downloads | Descartado: o botão de downloads só aparece quando há download; quase ninguém vê esse estado. |

Como verificar: com um favorito dentro de uma pasta, abrir Favoritos (o campo já vem com o foco), digitar parte do nome ou do endereço e ver o favorito com "em *pasta*".

## 2. Objetivo e fora de escopo

**Objetivo:** um campo "Buscar nos favoritos" no topo da página acha favoritos e pastas de toda a árvore pelo nome ou endereço, mostra onde cada um mora e permite agir sobre eles ali mesmo.

**Fora de escopo:**
- Buscar favoritos na barra de endereço (as sugestões já fazem isso).
- Ordenar por data ou por uso; selecionar vários de uma vez.

## 3. Histórias de usuário

- Como **quem guarda favoritos em pastas**, quero **digitar parte do nome** para **achar o favorito sem abrir pasta por pasta**.
- Como **quem importou favoritos de outro navegador**, quero **ver em que pasta cada achado mora** para **organizar sem me perder**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Favorito "Gatos pretos" dentro da pasta "Leitura", página aberta na raiz | digito "GATOS" (ou "127.0.0.1 gatos") | o favorito aparece com "em Leitura" e "1 encontrado" é anunciado | E2E + unitário |
| CA-02 | Busca com palavras | as palavras estão no título ou no endereço, em qualquer ordem, com ou sem acento | o item aparece; se faltar uma palavra, não | unitário |
| CA-03 | Busca sem achados | digito algo que não existe | "Nenhum favorito encontrado. Tente outra palavra ou parte do endereço." | E2E |
| CA-04 | Texto na busca | aperto Esc no campo | a busca limpa e a página fica; Esc de novo fecha a página, como antes | E2E |
| CA-05 | Achado dentro de "Leitura" | abro "Mover para…" | as opções são a raiz e as outras pastas, não "Leitura"; mover atualiza o "em …" | E2E |
| CA-06 | Achado que é pasta | clico nele | a pasta abre sem a busca e o foco vai para a primeira linha dela | E2E |
| CA-07 | Mais de 200 achados | busco | a lista para em 200 e diz "Mais de 200 encontrados; digite mais para refinar" | unitário |
| CA-08 | Achados na tela | axe WCAG 2.1 AA | zero violações | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Abrir Favoritos: o campo de busca, acima dos botões, recebe o foco (como no histórico).
2. Digitar filtra na hora toda a árvore: pastas primeiro, depois favoritos, cada grupo em ordem de título. Cada linha mostra o domínio e "em *pasta*" ("em Favoritos" na raiz).
3. Mover, renomear e apagar funcionam nos achados como na pasta aberta.
4. Abrir uma pasta (achado ou trilha) limpa a busca; "Nova pasta" também, para mostrar onde a pasta nasce.

**Estados de erro:** não há chamada nova; erros de mover/renomear/apagar seguem o caminho de sempre.

**Acessibilidade:** campo com nome "Buscar nos favoritos" (`type="search"`); a contagem fica numa região `status` visível; a seção da lista se chama "Resultados da busca nos favoritos" durante a busca; o aviso de nada encontrado recebe o foco se a última linha achada for apagada (FEAT-134); abrir pasta achada segue o FEAT-143.

**Textos:** `bookmarks.searchLabel`, `searchPlaceholder`, `noResults`, `found`, `where`, `searchResults`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `bookmark-tree.ts` (`searchBookmarks`) | regra pura: casar palavras sem caixa/acento, ordenar, limitar, caminho da pasta |
| `ui` | `use-bookmarks.ts` (`useListedRows`) | o que a lista mostra: pasta aberta ou achados |
| `ui` | `BookmarksSearch.tsx`, `BookmarksPage.tsx`, `BookmarkRow.tsx` | campo, contagem e "em *pasta*"; "Mover" usa a pasta do próprio item |

Sem canal IPC novo: a página já recebe a árvore inteira em `bookmarks:list`.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava algo em disco? | Não; o texto da busca vive só no estado da página e some ao fechar. |
| Expõe algo novo via IPC? | Não. |
| Permissão sensível? | Não. |
| Memória/CPU | Só com a página aberta e só ao digitar: um filtro sobre a árvore já carregada (memoizado por texto e árvore), no máximo 200 linhas desenhadas. Nada residente nem periódico; benchmark não se aplica. |
| Log? | Nenhum. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-07 | `searchBookmarks` | `src/ui/features/bookmarks/bookmark-tree.test.ts` |
| CA-01, CA-03, CA-04, CA-08 | busca, nada achado, Esc, axe | `tests/e2e/bookmarks-search.spec.ts` |
| CA-05, CA-06 | mover e abrir pasta de um achado | `tests/e2e/bookmarks-search.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `ui`: `searchBookmarks` + testes
- [x] `ui`: campo, contagem, "em *pasta*", Esc
- [x] E2E e captura antes/depois
- [x] Requisito RF-DAT-14 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Buscar no principal (SQL) ou na UI? | SQL novo · filtrar a árvore já carregada | Na UI: a árvore já está na página; sem IPC novo e sem ida e volta a cada tecla. |
| 2 | Campo com foco ao abrir? | sim · não | Sim, como no histórico: quem abre favoritos quase sempre procura um. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-13 | Criação e implementação (rotina diária de interface) |
