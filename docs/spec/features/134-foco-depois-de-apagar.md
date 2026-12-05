# FEAT-134 — Foco do teclado continua na lista depois de apagar ou abrir uma linha

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/134-foco-depois-de-apagar` |
| **Requisitos** | RNF-A11Y-01, RNF-A11Y-02 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-05 |

## 1. Problema

No histórico e nas abas guardadas, o botão de apagar (e, nas abas guardadas, o de abrir) tira a linha da lista. O botão apertado some junto e o foco do teclado cai no `body`: o próximo Tab recomeça do topo da página, e o leitor de tela não diz nada. Quem usa só o teclado e quer apagar várias linhas precisa voltar até a lista a cada uma (WCAG 2.4.3, ordem do foco).

## 2. Objetivo e fora de escopo

**Objetivo:** depois de apagar ou abrir uma linha que sai da lista, o foco vai para o mesmo controle da linha que tomou o lugar dela; se era a última, para o da nova última; se a lista esvaziou, para o aviso de lista vazia, que o leitor de tela lê.

**Fora de escopo:**
- Favoritos: apagar já passa por uma confirmação na própria linha, com outro fluxo; fica para outra execução.
- Listas das configurações (exceções, sites): poucas linhas e outro componente (`SiteList`).
- Mudar o visual: nenhuma cor ou CSS novo; o anel é o de sempre (FEAT-101).

## 3. Histórias de usuário

- Como **quem usa só o teclado ou leitor de tela**, quero **continuar na lista depois de apagar uma linha** para **apagar a seguinte com mais um Enter, sem percorrer a página de novo**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Histórico com três páginas | Apaga a do meio pelo teclado | O foco vai para "Remover" da linha que tomou o lugar | E2E |
| CA-02 | A linha apagada era a última | Apaga | O foco vai para "Remover" da nova última | E2E |
| CA-03 | Só uma linha (ou "Apagar tudo") | Apaga | O foco vai para o aviso "Nenhuma página no histórico ainda." | E2E |
| CA-04 | Abas guardadas com duas abas | Abre uma pelo teclado; depois apaga a outra | O foco vai para o "abrir" da que ficou; depois para o aviso "Nenhuma aba guardada." | E2E |
| CA-05 | — | Conta onde o foco cai | Mesmo lugar, ou a nova última, ou nenhum com a lista vazia | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. No clique (mouse ou Enter/Espaço), a página anota quantos controles do mesmo tipo vêm antes do apertado.
2. Quando a lista muda, se o foco caiu no `body`, ele vai para o controle do mesmo tipo nessa posição (ou o último), ou para o aviso de lista vazia.
3. Se o usuário já pôs o foco em outro lugar (o campo de busca, por exemplo), nada muda.
4. Nas abas guardadas, "Abrir todas" e "Apagar o grupo" levam o foco para a primeira linha do grupo seguinte (ou a última linha que sobrou).

**Estados de erro e como aparecem ao usuário:** se apagar falhar, a linha fica, o aviso de erro de sempre aparece e o foco não se mexe.

**Acessibilidade:** o aviso de lista vazia ganha `tabIndex={-1}`: recebe o foco por código, mas não entra na ordem do Tab.

**Textos:** nenhum novo.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/shared/use-focus-after-removal.ts` (novo) | Hook: `mark` no clique, `useLayoutEffect` na mudança da lista; conta pura `focusIndexAfterRemoval` |
| `ui` | `src/ui/features/history/HistoryPage.tsx` | Marca "Remover" e "Apagar tudo"; aviso vazio focável |
| `ui` | `src/ui/features/saved-tabs/SavedTabsPage.tsx` | Marca abrir/apagar (linha e grupo); grupo vira `SavedTabGroupSection` (limite de linhas do lint) |

Os controles são achados por `data-row-focus="<tipo>"` e o aviso por `data-empty-focus`, dentro do contêiner da página.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: um `ref` por página aberta e um `querySelectorAll` dentro da página só no clique e na mudança seguinte da lista. Nada residente, periódico ou animado; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-03 | Enter nos botões de "Remover" e leitura do `document.activeElement` | `tests/e2e/focus-after-removal.spec.ts` |
| CA-04 | Enter em abrir e apagar nas abas guardadas | `tests/e2e/focus-after-removal.spec.ts` |
| CA-05 | `focusIndexAfterRemoval` | `src/ui/shared/use-focus-after-removal.test.ts` |

Os dois E2E falham sem a mudança (o foco fica no `body`) e passam com ela.

## 9. Tarefas

- [x] Spec
- [x] `ui`: hook e as duas páginas
- [x] Testes dos critérios de aceite
- [x] TODO.md

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Para onde vai o foco depois de apagar? | Mesmo controle da linha seguinte · topo da lista · campo de busca | Mesmo controle da linha seguinte: apagar várias é Enter, Enter, Enter |
| 2 | E com a lista vazia? | Aviso de lista vazia · título da página · fechar | Aviso de lista vazia: o leitor de tela diz que acabou |

## 11. Homologação

- [ ] No Windows, com Tab até "Remover" no histórico e Enter várias vezes, o anel azul passa de linha em linha e termina no aviso
- [ ] O mesmo nas abas guardadas (Ctrl+Shift+G)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-05 | Criação e implementação |
