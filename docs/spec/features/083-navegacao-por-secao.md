# FEAT-083 — Navegação das configurações direto para cada seção

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/083-navegacao-por-secao` |
| **Requisitos** | RF-NAV-15, RNF-A11Y-01, RNF-A11Y-02, RNF-PERF-01 |
| **Pilar principal** | Recursos (usabilidade da interface) |
| **Fase do TODO** | Fase 14 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, a pedido do Matheus · 2026-11-28 |

## 1. Problema

O Matheus pediu "nas configurações, uma lista à esquerda onde o usuário pode clicar e ir direto para aquela seção". O FEAT-081 já pôs uma navegação lateral, mas ela leva só aos 6 grupos: para chegar em "Limpar ao sair" é preciso clicar em "Privacidade e segurança" e rolar por outras quatro seções.

## 2. Objetivo e fora de escopo

**Objetivo:** a navegação lateral mostra, abaixo do grupo em que o usuário está, as seções dele; clicar numa seção rola até ela, põe o foco no título e acende a borda por um instante. Ao rolar, a seção na tela fica marcada. Com busca, todos os grupos mostram as seções achadas. Setas, Home e End andam entre os itens.

**Fora de escopo:**
- Listar as 15 seções sempre abertas: não cabe numa janela de 800 px de altura sem rolar a própria lista.
- Seções na faixa horizontal da janela estreita (< 760 px): lá ficam só os grupos; a busca acha a seção.
- Mudar o conteúdo das seções.

## 3. Histórias de usuário

- Como **usuário**, quero **clicar em "Limpar ao sair" na lista** para **chegar lá sem rolar**.
- Como **usuário de teclado**, quero **andar pela lista com as setas** para **não passar por cada item com Tab**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Configurações abertas | — | Abaixo do grupo na tela aparecem as seções dele, na ordem da página; grupo com uma seção só não repete o nome | unitário + E2E |
| CA-02 | Configurações abertas | Clica numa seção da navegação | A página rola até ela, o foco vai para o título (`h3`), o item ganha `aria-current="location"` e o grupo, `aria-current="true"` | E2E |
| CA-03 | Foco num item da navegação | Aperta seta para baixo/cima, Home ou End | O foco vai para o próximo/anterior/primeiro/último item; Enter leva à seção | E2E |
| CA-04 | Busca com texto | — | Todos os grupos achados mostram só as seções achadas | unitário + E2E |
| CA-05 | Tema claro e escuro | — | Cores com `light-dark()`; sem violações do axe (E2E de acessibilidade existente) | E2E |

## 5. Comportamento e interface

1. A lista mostra os 6 grupos, como antes. O grupo em que o usuário está se abre e mostra as seções, recuadas e ligadas ao grupo por um fio à esquerda; a seção atual acende o fio.
2. Clicar num grupo leva ao título do grupo e marca a primeira seção dele. Clicar numa seção leva à seção.
3. Ao chegar numa seção pela lista, a borda do cartão fica na cor de destaque por ~1 s e volta sozinha (só cor; com movimento reduzido, quase instantâneo).
4. Ao rolar, vale a seção mais alta dentro da faixa de leitura. A seção escolhida na lista fica marcada enquanto estiver na faixa, para que uma seção curta no fim da página (que não chega ao topo) não perca a marca.

**Acessibilidade:** os itens são botões dentro do `<nav>`; seção atual com `aria-current="location"`. Foco visível nos itens e no título que recebe o foco. Setas, Home e End reaproveitam `nextRadioIndex`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `settings-catalog.ts` (+ teste) | `groupOf` e `navSectionsOf`, funções puras |
| `ui` | `SettingsNav.tsx` | Grupos, seções do grupo aberto e setas |
| `ui` | `settings-jump.ts` | Rolar, focar e acender a seção |
| `ui` | `use-active-section.ts` (antes `use-active-group.ts`) | Seção na tela, com um `IntersectionObserver` |
| `ui` | `SettingsPage.tsx`, `styles/settings.css` | Ligação e visual |

Sem IPC, contrato, dado ou dependência nova.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo via IPC? | Não. |
| Impacto de memória/CPU | Só com as configurações abertas: até 5 botões a mais na lista e o mesmo `IntersectionObserver` olhando 15 blocos em vez de 6 grupos, sem ouvir `scroll`. A animação de chegada é de cor, roda uma vez e acaba. Não medido: a diferença fica abaixo do ruído de ±8 MB medido no FEAT-081. |
| Algum dado vai para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04 | `groupOf`, `navSectionsOf` | `src/ui/features/settings/settings-catalog.test.ts` |
| CA-01..CA-04 | Fluxos na interface real | `tests/e2e/settings-navigation.spec.ts` |
| CA-05 | axe nas configurações | `tests/e2e/accessibility.spec.ts` (existente) |

## 9. Tarefas

- [x] Spec
- [x] Catálogo, navegação, salto e seção ativa
- [x] Testes unitários e E2E
- [x] Capturas antes/depois

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quais seções mostrar na lista? | Todas sempre · Só do grupo atual | Só do grupo atual (todas durante a busca): cabe na janela sem rolar a lista |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação |
