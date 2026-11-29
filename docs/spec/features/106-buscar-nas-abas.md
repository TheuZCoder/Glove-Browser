# FEAT-106 — Buscar nas abas abertas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/106-buscar-nas-abas` |
| **Requisitos** | RF-NAV-23 (novo), RNF-A11Y-01 |
| **Pilar principal** | Recursos (menos abas repetidas) |
| **Fase do TODO** | Fase 19 (item 6 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | ADR-0019 |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

Com muitas abas, os títulos ficam ilegíveis e o usuário abre o mesmo site de novo, o que custa memória.

## 2. Objetivo e fora de escopo

**Objetivo:** Ctrl+Shift+A (a mesma tecla do Chrome) ou o botão de lupa da barra abrem um painel ao lado da página (FEAT-075) com as abas desta janela, inclusive as suspensas. O texto filtra pelo título e pelo endereço, sem ligar para acento nem maiúscula, e todas as palavras precisam estar. Setas escolhem, Enter vai para a aba escolhida (ou a primeira), cada linha tem o botão de fechar a aba, Esc fecha o painel.

**Fora de escopo:**
- Abas de outras janelas: ir para uma aba de outra janela exige um canal novo entre janelas; fica para quando alguém pedir.
- Buscar no histórico ou nos favoritos: a barra de endereço já faz (FEAT-021, FEAT-088).

## 4. Critérios de aceite

- **CA-01** — Ctrl+Shift+A, com o foco na página ou na interface, abre o painel com o campo focado e todas as abas menos a nova guia.
- **CA-02** — O texto filtra pelo título e pelo endereço, sem acento nem maiúscula.
- **CA-03** — Setas escolhem (dando a volta), Enter vai para a aba e fecha o painel.
- **CA-04** — O botão da barra abre o painel; fechar uma aba pela lista a tira da faixa; Esc fecha.
- **CA-05** — No modo tela compartilhada (FEAT-061), as outras abas aparecem mascaradas, como na faixa.

## 6. Design técnico

- `domain/shortcuts.ts` e `application/browser-commands.ts`: comando `open-tab-search`; `composition/key-input.ts` manda `EventChannel.openTabSearch` para a UI (como o Ctrl+H).
- `ui/features/tab-search/filter-tabs.ts`: `filterTabs` e `stepSelection`, puras.
- `ui/features/tab-search/use-tab-search.ts` (estado e teclado) e `TabSearch.tsx` (desenho): `combobox` com `aria-activedescendant` e `listbox`.
- `ui/shared/use-page-overlay.ts`: motivo `tab-search`, ao lado da página.

## 7. Privacidade, segurança e recursos

- **Dados:** nenhum novo; a lista é o estado que a UI já recebe.
- **Memória/CPU:** zero em repouso; nada roda com o painel fechado.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-02, CA-03 (regras) | `ui/features/tab-search/filter-tabs.test.ts` |
| Unitário | O atalho e o comando | `domain/shortcuts.test.ts`, `application/browser-commands.test.ts` |
| E2E | CA-01 a CA-04 | `tests/e2e/tab-search.spec.ts` |

## 11. Homologação

- [ ] No Windows, com 15 abas, achar uma pelo nome do site com Ctrl+Shift+A e Enter
- **Homologado por / data:**

## Histórico

- 2026-11-29 — Implementado a pedido do Matheus (item 6 da 3ª rodada).
