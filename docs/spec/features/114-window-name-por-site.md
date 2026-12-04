# FEAT-114 — `window.name` não passa de um site para outro

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/114-window-name-por-site` |
| **Requisitos** | RF-PRV-30 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 20 (item 5 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

`window.name` é um texto que a página grava na aba e que continua lá depois que a aba muda de site. Um rastreador grava um identificador no site A e lê no site B, sem cookie nenhum. O Firefox e o Safari apagam ao trocar de site; o Chromium, não. Conferido no Electron 45.5: o nome sobrevive à navegação pela barra e por link. A opção do Chromium `ClearCrossSiteCrossBrowsingContextGroupWindowName` só resolve a navegação pela barra.

## 2. Objetivo e fora de escopo

**Objetivo:** quando o documento principal da aba é de outro site (domínio registrável) que o anterior, a página encontra `window.name` vazio, antes de qualquer script dela. No mesmo site (inclusive outro subdomínio), nada muda.

**Fora de escopo:**
- Quadros internos (`iframe`): o nome deles é dado pela página que os cria.
- O primeiro documento da aba: o nome de `window.open(url, nome)` vem do próprio pedido.
- Exceção por site: o apagamento vale sempre; nenhum site depende de ler o nome deixado por outro.

## 4. Critérios de aceite

- **CA-01** — No mesmo site, o nome gravado continua.
- **CA-02** — Por link (navegação pela página) para outro site, a página nova encontra o nome vazio.
- **CA-03** — Pela barra, para outro site, idem.

## 6. Design técnico

- `domain/window-name.ts`: `WindowNameSites` guarda o site do último documento de cada aba e diz se o novo é de outro site.
- `infrastructure/electron/window-name.ts`: responde ao pedido síncrono do script das abas. O endereço vem do quadro (`senderFrame.url`), não do script; só o documento principal conta; a aba fechada é esquecida.
- `preload/page/window-name.ts`: primeira coisa do script das abas; apaga o nome se o principal disser. O nome é do quadro, então apagar no mundo isolado vale para a página (conferido).

## 7. Privacidade, segurança e recursos

- **Privacidade:** fecha um canal de rastreio entre sites que passa por cima do bloqueio de cookies de terceiros.
- **Memória/CPU:** um pedido síncrono pequeno por documento principal (já há o dos filtros cosméticos) e um site por aba na memória.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Primeiro documento, mesmo site, troca, volta, abas separadas | `domain/window-name.test.ts` |
| E2E | CA-01 a CA-03 (CA-02 e CA-03 falhavam sem a mudança) | `tests/e2e/window-name.spec.ts` |

## 11. Homologação

- [ ] No Windows, navegar entre alguns sites e conferir que logins e pagamentos seguem funcionando
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 5 da 4ª rodada).
