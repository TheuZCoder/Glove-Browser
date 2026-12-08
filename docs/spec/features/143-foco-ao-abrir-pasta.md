# FEAT-143 — Foco do teclado ao abrir e subir de pasta nos favoritos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/143-foco-ao-abrir-pasta` |
| **Requisitos** | RNF-A11Y-01 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-08 |

## 1. Problema

O FEAT-140 deixou de fora a troca de pasta nos favoritos. Abrir uma pasta pela lista tira da página o botão apertado (a lista passa a mostrar o que há dentro dela), e subir pela seta "Voltar à pasta de cima" até a raiz faz a seta sumir. Nos dois casos o foco do teclado cai no `body`: o próximo Tab recomeça do topo da página e o leitor de tela não diz nada (WCAG 2.4.3, ordem do foco).

## 2. Objetivo e fora de escopo

**Objetivo:**
- Entrar numa pasta: o foco vai para a primeira linha dela; se ela está vazia, para o aviso "Esta pasta está vazia.".
- Subir até onde o botão apertado some: o foco vai para a pasta de onde se veio, como num gerenciador de arquivos.
- Se o botão apertado continua na página (seta num nível fundo, trilha), o foco fica nele.

**Fora de escopo:**
- "Limpar ao sair" nas configurações (botões desativados durante a gravação).
- Mudar o visual: nenhuma cor ou CSS novo.

## 3. Histórias de usuário

- Como **quem usa só o teclado ou leitor de tela**, quero **continuar na lista ao abrir ou sair de uma pasta dos favoritos** para **navegar pelas pastas sem voltar do topo da página**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-07 | "Três" com a pasta "Cinco" dentro | Enter em "Abrir a pasta Três" | O foco vai para "Abrir a pasta Cinco" | E2E |
| CA-08 | Dentro de "Três" | Enter em "Cinco", que está vazia | O foco vai para o aviso "Esta pasta está vazia." | E2E |
| CA-09 | Dentro de "Cinco" | Enter na seta duas vezes | Na primeira o foco fica na seta; na segunda (raiz) vai para "Abrir a pasta Três" | E2E |
| CA-10 | Árvore com pastas aninhadas | Sobe um ou vários níveis, entra, salta de lado | A pasta de onde se veio é a filha da aberta no caminho; nenhuma ao entrar ou saltar | Unitário |

(CA-01 a CA-06 são do FEAT-140, no mesmo arquivo de teste.)

## 5. Comportamento e interface

Hook novo `useFolderFocus(containerRef, nodes, currentId)` na seção da pasta aberta, com o mesmo contêiner do FEAT-140. Quando a pasta aberta muda e o foco se perdeu, foca o botão da pasta de onde se veio (`data-folder-id`), senão a primeira linha (`data-row-entry`), senão o aviso de pasta vazia (`data-empty-focus`, do FEAT-134). A conta de "pasta de onde se veio" é a função pura `childOnPathFrom` em `bookmark-tree.ts`.

**Acessibilidade:** a seção já tem como nome o título da pasta aberta; com o foco na primeira linha, o leitor lê a pasta e o item. Se o usuário já pôs o foco em outro lugar, ele fica onde está.

**Textos:** nenhum novo.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/features/bookmarks/use-folder-focus.ts` (novo) | Foco ao trocar de pasta |
| `ui` | `src/ui/features/bookmarks/bookmark-tree.ts` | `childOnPathFrom`: a pasta de onde se veio |
| `ui` | `src/ui/features/bookmarks/BookmarksPage.tsx` | Usa o hook na seção da pasta aberta |
| `ui` | `src/ui/features/bookmarks/BookmarkRow.tsx` | Marca o botão de cada linha e o id da pasta |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: um `ref` com o id da pasta anterior e um efeito que só roda quando a árvore ou a pasta aberta muda (no máximo três `querySelector` dentro da lista). Nada residente, periódico ou animado; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-07..CA-09 | Pastas criadas pela API da UI antes de abrir a página; Enter nos botões e leitura do `document.activeElement` | `tests/e2e/bookmarks-focus.spec.ts` |
| CA-10 | `childOnPathFrom` | `src/ui/features/bookmarks/bookmark-tree.test.ts` |

O E2E falha sem a mudança (o foco fica no `body`) e passa com ela.

## 9. Tarefas

- [x] Spec
- [x] `ui`: hook `useFolderFocus`, `childOnPathFrom`, marcações na linha
- [x] Testes dos critérios de aceite
- [x] TODO.md

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Para onde vai o foco ao entrar numa pasta? | Primeira linha · título da página · seção | Primeira linha: é onde o próximo passo acontece, e o nome da seção (título da pasta) já é lido junto |
| 2 | E ao subir? | Primeira linha · pasta de onde se veio | Pasta de onde se veio: quem desceu para olhar volta ao mesmo lugar, como num gerenciador de arquivos |

## 11. Homologação

- [ ] No Windows, em Favoritos com uma pasta que tem outra dentro: Tab até a pasta, Enter; o anel azul fica na primeira linha de dentro
- [ ] Shift+Tab até a seta "Voltar à pasta de cima", Enter até chegar na raiz: o anel fica na pasta de onde se veio
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-08 | Criação e implementação |
