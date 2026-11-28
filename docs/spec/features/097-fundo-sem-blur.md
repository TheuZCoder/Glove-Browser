# FEAT-097 — Fundo da nova guia sem `filter: blur`

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/097-fundo-sem-blur` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 17 (item 14 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

As duas manchas de luz do fundo da nova guia eram retângulos com `filter: blur(90px)`. O desfoque é refeito pela GPU a cada vez que a página muda de tamanho, e a nova guia é a página que mais aparece.

## 2. Objetivo e fora de escopo

**Objetivo:** o mesmo visual com `radial-gradient(closest-side, cor 25%, transparent)`, que já nasce desfocado. Cada mancha cresce 180 px para cada lado, o quanto o desfoque espalhava. Uma camada com `overflow: hidden` corta o que passa da página, sem barra de rolagem horizontal.

**Fora de escopo:** mudar o desenho da nova guia.

## 4. Critérios de aceite

- **CA-01** — A nova guia fica visualmente igual (conferido por captura antes e depois, 1280 × 860).
- **CA-02** — Não aparece rolagem horizontal (`scrollWidth` igual a `clientWidth`).
- **CA-03** — Menos CPU ao redimensionar a janela e nenhuma memória a mais.

## 7. Privacidade, segurança e recursos

Medido com o Glove solto (sem Playwright), só a nova guia, 2 rodadas de cada:

| | `blur(90px)` | `radial-gradient` |
|---|---|---|
| CPU redimensionando (40 trocas de tamanho em 4 s) | 58,6% / 56,6% | 24,2% / 24,2% |
| Memória total | 309,5 / 311,2 MB | 293,4 / 294,7 MB |
| GPU | 92,3 / 93,1 MB | 93,1 / 92,6 MB |
| CPU parada | 0,4% / 0,5% | 0,4% / 0,4% |

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| E2E | Nova guia, acessibilidade e contraste continuam passando | `tests/e2e/accessibility.spec.ts`, `tests/e2e/light-theme-contrast.spec.ts`, `tests/e2e/top-sites.spec.ts` |
| Medição | CA-03, com um script temporário em `tests/benchmark` (não versionado) | — |

## 11. Homologação

- [ ] No Windows, abrir a nova guia nos temas claro e escuro e conferir o fundo
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
