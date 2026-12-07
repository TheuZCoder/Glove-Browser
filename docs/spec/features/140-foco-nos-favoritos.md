# FEAT-140 — Foco do teclado continua nos favoritos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/140-foco-nos-favoritos` |
| **Requisitos** | RNF-A11Y-01, RNF-A11Y-02 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-07 |

## 1. Problema

O FEAT-134 e o FEAT-137 mantiveram o foco do teclado no histórico, nas abas guardadas e nas listas das configurações, mas deixaram de fora a página de favoritos. Nela, quase toda ação tira do lugar o controle apertado e o foco cai no `body`:

- apagar um favorito, confirmar o apagar de uma pasta ou mover um item para outra pasta (a linha sai da pasta aberta);
- pedir para apagar uma pasta (a lixeira some e a confirmação aparece sem foco); cancelar a confirmação;
- salvar ou cancelar o novo nome; criar ou cancelar uma pasta nova (o campo some).

O próximo Tab recomeça do topo da página e o leitor de tela não diz nada (WCAG 2.4.3, ordem do foco).

## 2. Objetivo e fora de escopo

**Objetivo:**
- Linha que sai da pasta aberta (apagar, confirmar, mover): o foco vai para o mesmo controle da linha que tomou o lugar; se era a última, para o da nova última; se a pasta esvaziou, para o aviso "Esta pasta está vazia." (igual ao FEAT-134).
- Confirmação de apagar pasta: abre com o foco em "Cancelar" (o lado seguro, porque apaga tudo o que há na pasta); cancelar devolve o foco à lixeira.
- Campo de novo nome e de pasta nova: ao fechar, o foco volta ao lápis da linha ou a "Nova pasta".

**Fora de escopo:**
- Abrir uma pasta pela lista ou pela trilha (o foco ali é outra decisão: primeira linha ou título).
- "Limpar ao sair" nas configurações (botões desativados durante a gravação).
- Mudar o visual: nenhuma cor ou CSS novo.

## 3. Histórias de usuário

- Como **quem usa só o teclado ou leitor de tela**, quero **continuar no mesmo lugar dos favoritos depois de apagar, mover ou renomear** para **seguir arrumando sem voltar do topo da página**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Quatro pastas | Enter na lixeira de "Dois"; Enter em "Cancelar" | O foco vai para "Cancelar" e depois volta para "Apagar Dois" | E2E |
| CA-02 | A confirmação aberta | Enter em "Apagar" | A pasta sai e o foco vai para "Apagar Três" | E2E |
| CA-03 | Três pastas | Move "Três" pelo seletor | O foco vai para "Mover Quatro para" | E2E |
| CA-04 | Uma pasta | Renomeia e salva com Enter; abre e cancela | O foco volta ao lápis "Renomear ..." | E2E |
| CA-05 | A raiz | Cria e cancela uma pasta nova | O foco volta a "Nova pasta" | E2E |
| CA-06 | Quatro pastas | Apaga todas pelo teclado | O foco termina no aviso "Esta pasta está vazia." | E2E |

## 5. Comportamento e interface

Usa o hook `useFocusAfterRemoval` do FEAT-134 na seção da pasta aberta, com a árvore (`all`, que só muda quando é lida de novo) como gatilho. Hook novo `useReturnFocus(isOpen)`: na passagem de aberto para fechado, se o foco se perdeu, devolve ao botão que abriu. O botão "Cancelar" da confirmação recebe `autoFocus`.

**Acessibilidade:** o aviso de pasta vazia ganha `tabIndex={-1}` (recebe o foco por código, fora da ordem do Tab). Se o usuário já pôs o foco em outro lugar, ele fica onde está.

**Textos:** nenhum novo.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/shared/use-return-focus.ts` (novo) | Devolve o foco a quem abriu, ao fechar |
| `ui` | `src/ui/shared/use-focus-after-removal.ts` | Exporta `focusWasLost` (usado pelos dois hooks) |
| `ui` | `src/ui/features/bookmarks/BookmarksPage.tsx` | Contêiner do hook; aviso vazio focável; "Nova pasta" |
| `ui` | `src/ui/features/bookmarks/BookmarkRow.tsx` | Marca lixeira, confirmação e seletor; lápis e lixeira recebem o foco de volta |
| `ui` | `src/ui/features/bookmarks/BookmarksToolbar.tsx` | `ref` em "Nova pasta" |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: três `ref` por linha visível, um efeito que só compara dois booleanos quando o campo abre ou fecha e um `querySelectorAll` dentro da lista só no clique e na releitura da árvore. Nada residente, periódico ou animado; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-06 | Pastas criadas pela API da UI; Enter nos botões e leitura do `document.activeElement` | `tests/e2e/bookmarks-focus.spec.ts` |

O E2E falha sem a mudança (o foco fica no `body`, os três testes) e passa com ela. A conta de posição já é coberta pelo unitário do FEAT-134.

## 9. Tarefas

- [x] Spec
- [x] `ui`: hook `useReturnFocus`, página, linha e barra dos favoritos
- [x] Teste dos critérios de aceite
- [x] TODO.md

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Onde começa o foco na confirmação de apagar pasta? | "Apagar" (Enter-Enter rápido) · "Cancelar" (seguro) | "Cancelar": apagar a pasta leva tudo o que há nela, e um Enter a mais não deve apagar sem querer |
| 2 | Para onde vai o foco depois de criar a pasta? | A pasta nova · "Nova pasta" | "Nova pasta": a pasta nova é lida pelo leitor na lista, e quem cria várias segue com Enter |

## 11. Homologação

- [ ] No Windows, em Favoritos com três ou mais pastas: Tab até a lixeira de uma pasta, Enter; o anel azul fica em "Cancelar"; Enter volta à lixeira; Enter e Tab até "Apagar", Enter: o anel passa para a lixeira da pasta seguinte
- [ ] Renomear com o teclado e salvar com Enter: o anel volta ao lápis
- [ ] Mover um favorito pelo seletor: o anel fica no seletor da linha seguinte
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-07 | Criação e implementação |
