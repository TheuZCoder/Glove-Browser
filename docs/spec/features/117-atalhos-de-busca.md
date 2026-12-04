# FEAT-117 — Atalhos de busca na barra

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/117-atalhos-de-busca` |
| **Requisitos** | RF-NAV-26 (novo), RF-NAV-10 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 20 (item 9 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

Para buscar direto num site (Wikipédia, YouTube), a pessoa abre o site e busca lá, ou usa os "!bangs" do DuckDuckGo, que passam a busca pelo servidor do DuckDuckGo antes de mandar ao site.

## 2. Objetivo e fora de escopo

**Objetivo:** digitar na barra a palavra de um atalho, um espaço e o termo vai direto à busca daquele site, decidido no próprio Glove. Vêm prontos `w` (Wikipédia em português), `yt` (YouTube), `m` (OpenStreetMap) e `gh` (GitHub); o usuário cria os dele em Configurações > Buscador, que valem por cima dos prontos com a mesma palavra. A primeira sugestão da barra mostra "Buscar “termo” em Site".

**Fora de escopo:**
- Editar ou esconder os atalhos prontos (o do usuário com a mesma palavra já toma o lugar).
- Sugestões vindas do site (seria consultar a rede enquanto se digita).

## 4. Critérios de aceite

- **CA-01** — "w gato" mostra como primeira sugestão "Buscar “gato” em Wikipédia"; Enter abre a busca da Wikipédia.
- **CA-02** — Um atalho do usuário busca no endereço dele, com o termo codificado no lugar do `%s`.
- **CA-03** — O atalho criado aparece na lista e sai com "Apagar"; fica salvo nas preferências (versão 25).
- **CA-04** — Palavra com espaço ou acento, endereço sem `%s` ou fora de http(s), ou palavra repetida: recusado, com o motivo.
- **CA-05** — A palavra sozinha (`w`) ou texto que não começa por um atalho continua como antes (endereço ou busca comum).

## 6. Design técnico

- `contracts/search-shortcuts.ts`: tipo, atalhos prontos e limites (30 atalhos, palavra `[a-z0-9]{1,12}`).
- `domain/search-shortcuts.ts`: `shortcutSearch` (o texto é um atalho?), `searchShortcutOf` e `normalizeSearchShortcuts` (o que vem de fora).
- `application/tab-loader.ts`: o atalho vale antes do buscador. `application/address-suggestions.ts`: sugestão `shortcut` no topo.
- Preferências versão 25, campo `searchShortcuts`; canal `settings:set-search-shortcuts` grava a lista inteira e recusa tudo se um item for inválido.
- UI: `SearchShortcutsSection` dentro da seção Buscador.

## 7. Privacidade, segurança e recursos

- **Privacidade:** a busca vai direto ao site escolhido, sem intermediário.
- **Segurança:** só endereços http(s); o termo é codificado (`encodeURIComponent`).
- **Memória/CPU:** zero; uma lista curta nas preferências.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01, CA-02, CA-04, CA-05 | `domain/search-shortcuts.test.ts` |
| Unitário | Sugestão no topo | `application/address-suggestions.test.ts` |
| Unitário | Preferências v25 e migração | `domain/preferences.test.ts`, `storage/migrations.test.ts` |
| E2E | CA-01 a CA-04 | `tests/e2e/search-shortcuts.spec.ts` |

## 11. Homologação

- [ ] No Windows, "w gato" e "yt gato" na barra
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 9 da 4ª rodada).
