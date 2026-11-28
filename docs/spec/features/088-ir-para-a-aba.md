# FEAT-088 — "Ir para a aba" na barra de endereço

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/088-ir-para-a-aba` |
| **Requisitos** | RF-DAT-07 (novo), RF-DAT-04 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 17 (item 5 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Com muitas abas, é comum abrir de novo um site que já está numa delas. Cada duplicata custa outra página na memória (~13 MB uma simples, 50 a 300 MB um site pesado).

## 2. Objetivo e fora de escopo

**Objetivo:** as sugestões da barra mostram primeiro, com o selo "Ir para a aba", até 2 abas desta janela cujo endereço ou título contém o texto digitado. Escolher a sugestão vai para a aba. O mesmo endereço não se repete abaixo, vindo do histórico ou dos favoritos.

**Fora de escopo:**
- Abas de outras janelas: a janela privada nunca vê as da normal, e vice-versa.
- Ir para a aba sozinho quando o endereço digitado já está aberto, sem escolher a sugestão: o usuário pode querer a segunda cópia.

## 4. Critérios de aceite

- **CA-01** — Com "gatos" aberto numa aba, digitar "gatos" na outra mostra "Gatos pretos · Ir para a aba" no topo; Enter nela ativa a aba, e o número de abas não muda.
- **CA-02** — A aba ativa e as novas guias não aparecem.
- **CA-03** — Com a tela compartilhada (FEAT-061), nada é sugerido, como antes.

## 6. Design técnico

- `contracts/suggestions.ts`: `AddressSuggestion` ganha `source: 'tab'` com `tabId`.
- `application/address-suggestions.ts`: as abas que casam vêm antes; o `Set` de endereços vistos começa com elas.
- `composition/data-handlers.ts`: as abas da janela que perguntou, pelo `sender` do IPC.
- UI: o escolhido com `source: 'tab'` chama `tabs.activate`.

## 7. Privacidade, segurança e recursos

- **Rede e dados:** nada novo; as abas são da própria janela e não saem dela.
- **Memória/CPU:** negativo quando evita uma aba duplicada; a busca percorre no máximo 30 abas a cada tecla, já com o atraso das sugestões.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Abas primeiro, sem repetir, no máximo 2, sem caixa | `application/address-suggestions.test.ts` |
| E2E | CA-01 | `tests/e2e/switch-to-tab.spec.ts` |
| E2E | CA-03 | `tests/e2e/presenting.spec.ts` (já existia) |

## 11. Homologação

- [ ] No Windows, com 10 abas, digitar parte do título de uma delas e escolher "Ir para a aba"
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
