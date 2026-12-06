# FEAT-137 — Foco do teclado continua nas listas das configurações depois de tirar um site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/137-foco-nas-listas-das-configuracoes` |
| **Requisitos** | RNF-A11Y-01, RNF-A11Y-02 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-06 |

## 1. Problema

O FEAT-134 manteve o foco do teclado no histórico e nas abas guardadas, mas deixou de fora as listas das configurações. Nelas, "Proteger", "Limitar", "Tirar", "Esquecer" etc. tiram a linha da lista; o botão apertado some e o foco cai no `body`. O próximo Tab recomeça do topo da página de configurações, longe da seção, e o leitor de tela não diz nada (WCAG 2.4.3, ordem do foco).

## 2. Objetivo e fora de escopo

**Objetivo:** nas listas de sites das configurações (componente `SiteList`: sites com a proteção desligada, liberados do limite de CPU, do cofre, com JavaScript desligado e impressões digitais aprendidas) e nas permissões lembradas, depois de tirar uma linha o foco vai para o mesmo botão da linha que tomou o lugar dela; se era a última, para o da nova última; se a lista esvaziou, para o aviso de lista vazia.

**Fora de escopo:**
- "Limpar ao sair" (sites que ficam): os botões ficam desativados enquanto o principal grava, e o foco não entra num botão desativado. Fica para outra execução, com um cuidado próprio.
- Favoritos (confirmação na linha) e regras próprias do bloqueador.
- Mudar o visual: nenhuma cor ou CSS novo.

## 3. Histórias de usuário

- Como **quem usa só o teclado ou leitor de tela**, quero **continuar na lista das configurações depois de tirar um site** para **tirar o seguinte com mais um Enter, sem voltar do topo da página**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Três sites com a proteção desligada | Tira o do meio pelo teclado | O foco vai para "Proteger" da linha que tomou o lugar | E2E |
| CA-02 | O site tirado era o último | Tira | O foco vai para "Proteger" do novo último | E2E |
| CA-03 | Só um site | Tira | O foco vai para o aviso "Nenhum site liberado." | E2E |
| CA-04 | Três permissões lembradas | Esquece as três como acima | O mesmo, terminando em "Nenhuma permissão lembrada." | E2E |

## 5. Comportamento e interface

Usa o hook `useFocusAfterRemoval` do FEAT-134, sem mudança nele. `SiteList` ganha um `div` em volta da lista e do aviso (o contêiner do hook, que não some quando a lista esvazia); a lista de "Sites com a proteção desligada" do bloqueador, que repetia a mesma marcação, passa a usar `SiteList`. Em "Permissões lembradas", o contêiner é a própria seção.

**Acessibilidade:** o aviso de lista vazia ganha `tabIndex={-1}` (recebe o foco por código, fora da ordem do Tab).

**Textos:** nenhum novo.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/shared/SiteList.tsx` | Marca o botão no clique; aviso vazio focável |
| `ui` | `src/ui/features/settings/BlockerSection.tsx` | Lista de exceções passa a ser `SiteList` (sem marcação repetida) |
| `ui` | `src/ui/features/settings/SitePermissionsSection.tsx` | Marca "Esquecer"; aviso vazio focável |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: um `ref` por lista e um `querySelectorAll` dentro da lista só no clique e na mudança seguinte dela. Nada residente, periódico ou animado; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-04 | Perfil aberto com três sites em cada lista; Enter nos botões e leitura do `document.activeElement` | `tests/e2e/settings-focus-after-removal.spec.ts` |

O E2E falha sem a mudança (o foco fica no `body`) e passa com ela. A conta de posição já é coberta pelo unitário do FEAT-134.

## 9. Tarefas

- [x] Spec
- [x] `ui`: `SiteList`, exceções do bloqueador e permissões lembradas
- [x] Teste dos critérios de aceite
- [x] TODO.md

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Para onde vai o foco? | Igual ao FEAT-134 | Igual ao FEAT-134: mesmo botão da linha seguinte, ou o aviso de lista vazia |

## 11. Homologação

- [ ] No Windows, em Configurações → Bloqueador, com dois ou mais sites liberados: Tab até "Proteger", Enter várias vezes; o anel azul passa de linha em linha e termina em "Nenhum site liberado."
- [ ] O mesmo em "Permissões lembradas"
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-06 | Criação e implementação |
