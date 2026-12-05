# FEAT-101 — Anel de foco do teclado igual em todo controle

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/101-foco-visivel` |
| **Requisitos** | RNF-A11Y-01, RNF-A11Y-03 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-11-29 |

## 1. Problema

O anel de foco do teclado da UI (contorno azul de 2 px) só valia para `button` e `input` (`base.css`). Os outros controles que o Tab alcança ficavam de fora:

- As listas de escolha (`<select>`: período de "Limpar dados", "Mover para" nos favoritos) mostravam o anel padrão do Chromium (`outline: auto`): fino, de outra cor (laranja no Linux) e diferente do resto da UI.
- A área de texto de "Minhas regras" e o texto das licenças tinham regras próprias, uma delas com outro tom de azul (`#1740a1`/`#7aa2ff`), assim como a aba selecionada.

Quem navega só pelo teclado perde a referência visual ao passar por esses controles. O axe da auditoria (FEAT-030) não confere foco.

## 2. Objetivo e fora de escopo

**Objetivo:** todo controle alcançável pelo teclado (botão, campo, lista de escolha, área de texto, link e elemento com `tabindex="0"`) mostra o mesmo anel, de uma cor só (`--focus-ring`), com contraste ≥ 3:1 sobre o fundo nos dois temas.

**Fora de escopo:**
- Barra de endereço, busca na página, busca da nova guia e do histórico: o campo não tem anel porque a caixa inteira acende (`:focus-within`); continua assim.
- Títulos que recebem foco por programa (`tabindex="-1"`, configurações): já têm regra própria com a mesma cor.

## 3. Histórias de usuário

- Como **usuário que navega só pelo teclado**, quero **ver onde está o foco em qualquer controle** para **não me perder nas configurações e nos favoritos**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Configurações abertas, tema claro ou escuro | chego pelo Tab na lista "Período" de Limpar dados | ela mostra contorno sólido de 2 px com contraste ≥ 3:1 sobre o fundo | E2E |
| CA-02 | Idem | chego pelo Tab na área de texto "Minhas regras" | idem | E2E |
| CA-03 | Idem | chego pelo Tab num botão ("Fechar configurações") | idem (sem regressão) | E2E |
| CA-04 | Qualquer tela | olho o anel de foco | é a mesma cor em todo controle (`--focus-ring`) | revisão do CSS |

## 5. Comportamento e interface

Só CSS. Uma variável nova no `:root`: `--focus-ring: light-dark(#1732a1, #758ffb)` (a cor que já era a maioria). Contraste: 10,5:1 no branco e 9,3:1 no fundo claro da UI; 6,2:1 e 5,7:1 nos fundos do escuro. A regra de `base.css` passa a cobrir `select`, `textarea`, `a[href]` e `[tabindex='0']`; as regras repetidas de `custom-filters.css` e `licenses.css` saíram, e abas e configurações usam a variável.

Capturas antes e depois (lista "Período" focada pelo teclado, claro e escuro): `glove/foco-visivel/` nos arquivos do projeto. Antes: anel fino laranja do Chromium. Depois: anel azul de 2 px, igual ao dos botões.

**Acessibilidade:** é o objetivo. Nenhum texto, nome acessível ou ordem de foco muda.

**Textos:** nenhum.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/app/styles/base.css` | variável `--focus-ring` e a regra única de `:focus-visible` |
| `ui` | `custom-filters.css`, `licenses.css`, `tabs.css`, `settings.css` | regras repetidas removidas ou trocadas pela variável |
| testes | `tests/e2e/focus-ring.spec.ts`, `tests/e2e/emulate-appearance.ts` | contorno lido do CSS calculado nos dois temas; `useAppearance` saiu do teste de contraste para ser reaproveitado |

O teste chega ao controle pelo Tab (para valer `:focus-visible`) e espera as transições acabarem: com movimento reduzido, `motion.css` dá 0,01 ms de transição a toda propriedade, e o contorno lido no mesmo instante do foco é o do caminho.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não |
| Grava algo em disco? | Não |
| Expõe algo novo à página ou via IPC? | Não |
| Permissão sensível? | Não |
| Impacto de memória/CPU | Nenhum: uma variável de CSS e quatro seletores numa regra que já existia; o CSS final fica menor (duas regras a menos). Sem JavaScript, animação ou efeito novo. Benchmark não se aplica. |
| Algo vai para log? | Não |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | "lista de escolha (período de Limpar dados) mostra o anel de foco do teclado" (claro e escuro); falha com o código antigo (`outline-style: auto`) | `tests/e2e/focus-ring.spec.ts` |
| CA-02 | "área de texto (Minhas regras) mostra o anel de foco do teclado" (claro e escuro) | `tests/e2e/focus-ring.spec.ts` |
| CA-03 | "botão (Fechar configurações) mostra o anel de foco do teclado" (claro e escuro) | `tests/e2e/focus-ring.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `ui`: variável `--focus-ring` e regra única
- [x] E2E dos critérios de aceite, conferido que falha antes da mudança
- [x] TODO atualizado

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Qual azul fica? | `#1732a1`/`#758ffb` · `#1740a1`/`#7aa2ff` | O primeiro: já era o de botões, campos e configurações, e passa com folga nos dois temas. |
| 2 | Seletor com `:where()` (especificidade zero)? | `:where()` · lista simples | Lista simples: mantém a especificidade que `button:focus-visible` e `input:focus-visible` já tinham, então nenhuma regra existente muda de vencedor (ex.: `.address-bar input { outline: 0 }` continua valendo, a caixa acende por `:focus-within`). |

## 11. Homologação

- [ ] No Windows, Configurações → Limpar dados: Tab até "Período" mostra o anel azul igual ao dos botões (claro e escuro)
- [ ] Favoritos: Tab até "Mover para" mostra o mesmo anel
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-29 | Criação |
