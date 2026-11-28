# FEAT-096 — "Mais visitados" na nova guia

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/096-mais-visitados` |
| **Requisitos** | RF-DAT-08 (novo), RF-DAT-01, RF-PRV-02 |
| **Pilar principal** | Interface |
| **Fase do TODO** | Fase 17 (item 13 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0012 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Os atalhos da nova guia eram fixos (GitHub, YouTube, Wikipedia, Reddit) e não tinham nada a ver com o que o usuário abre.

## 2. Objetivo e fora de escopo

**Objetivo:** ao abrir a nova guia, mostrar até 8 sites com mais visitas nos últimos 30 dias, do histórico local. Cada um abre na origem da página mais visitada do site e tem "tirar daqui". Sem histórico, ficam os atalhos fixos. Nunca na janela privada nem na Tor.

**Fora de escopo:**
- O ícone de cada site. Baixá-lo pediria um acesso a cada site toda vez que a guia abre, então fica a letra do site. O ícone das abas (FEAT-089) só existe enquanto a aba está aberta.
- Fixar ou reordenar os atalhos à mão.

## 4. Critérios de aceite

- **CA-01** — Com histórico, a nova guia mostra os sites somando as visitas de todas as páginas de cada um, do mais visitado para o menos, até 8, e só dos últimos 30 dias. Páginas internas (`glove://`) não contam.
- **CA-02** — "Tirar" some com o site da lista, que não volta; o histórico dele fica. Apagar todo o histórico zera a lista dos tirados.
- **CA-03** — A janela privada e a Tor mostram os atalhos fixos, e o principal não responde com nada a elas. Com a tela compartilhada (FEAT-061), nada vem do histórico.
- **CA-04** — Sem histórico, os atalhos fixos.

## 6. Design técnico

- `SqliteHistoryRepository.topSites(since, limit)`: um `GROUP BY glove_site(url)` com `SUM(visit_count)`. O `MAX(visit_count)` faz o SQLite devolver a URL da página mais visitada do site. `hideTopSite(site)` grava numa tabela nova `hidden_top_sites`, criada com `IF NOT EXISTS`, o que não precisa de migração. O `clear()` apaga essa tabela também.
- O IPC tem dois canais: `history:top-sites`, que só responde à UI de uma janela normal, e `history:hide-top-site`, que recebe o site validado pelo mesmo esquema das outras listas.
- Na UI, `TopSites.tsx` traz o hook `useTopSites` e a grade. `NewTabPage` usa `HomeLinks`, que escolhe entre os mais visitados e os atalhos fixos.

## 7. Privacidade, segurança e recursos

- **Dados:** só lê o histórico que já existe neste computador. A lista de tirados fica no mesmo arquivo e sai com "apagar histórico". Nada vai para a rede.
- **Segurança:** o site vem do esquema `site` (`[a-z0-9.:-]`, até 253 caracteres), e a consulta usa parâmetros.
- **Memória/CPU:** uma consulta SQLite ao abrir a nova guia; nada fica residente.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01, CA-02 | `infrastructure/storage/sqlite-history-repository.test.ts` |
| E2E | CA-01, CA-02, CA-03, CA-04 | `tests/e2e/top-sites.spec.ts` |

## 11. Homologação

- [ ] No Windows, navegar alguns dias e conferir que a nova guia mostra os sites certos, e que "tirar" não volta depois de reabrir o Glove
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
