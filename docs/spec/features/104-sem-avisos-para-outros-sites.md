# FEAT-104 — Sem avisos para outros sites

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/104-sem-avisos-para-outros-sites` |
| **Requisitos** | RF-PRV-27 (novo), RF-ADB-01 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 19 (item 4 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | ADR-0003, ADR-0005 |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

Há pedidos que só servem para avisar alguém do que o usuário fez: o `<a ping>` (o clique num link avisa outro endereço), o `navigator.sendBeacon` e os relatórios de CSP e da Reporting API, que levam o endereço da página visitada. As listas do bloqueador pegam os de rastreadores conhecidos; um destino que não está na lista passa. Conferido no E2E deste item: sem ele, o `ping` do link e o relatório de CSP para outro site chegavam ao servidor.

## 2. Objetivo e fora de escopo

**Objetivo:**
- `<a ping>` desligado em todo site, como no Firefox e no Safari (`hyperlinkAuditingEnabled=false`, na mesma opção do Chromium que já desliga o prefetch de DNS).
- Beacon, `ping` e relatório (`cspReport`) para **outro site** (domínio registrável) que não o da página são cancelados antes de sair, mesmo sem regra na lista, e contam como rastreador barrado.
- Os do próprio site passam, para não quebrar nada. Na exceção por site (FEAT-002) e com a proteção desligada, tudo passa.

**Fora de escopo:**
- Bloquear os avisos do próprio site: são do dono da página e quebrariam sites (logout, salvar rascunho ao sair).
- Mudar o que a página vê: o `sendBeacon` continua devolvendo `true`.

## 4. Critérios de aceite

- **CA-01** — O clique num link com `ping` não manda o aviso, para nenhum site.
- **CA-02** — Beacon e relatório de CSP para outro site não saem, e a aba conta um rastreador barrado.
- **CA-03** — O beacon para o próprio site (inclusive outro subdomínio) chega.
- **CA-04** — Com a proteção desligada no site, nada muda em relação ao Chromium (a exceção vale antes da regra).

## 6. Design técnico

- `domain/blocker/cross-site-reports.ts`: `isCrossSiteReport(resourceType, requestUrl, pageUrl)`, pura, pelo `siteOf`.
- `infrastructure/blocker/ghostery-blocker.ts`: no `onBeforeRequest`, depois da exceção por site e antes do motor; a página vem do frame principal ou da última navegação da aba (o beacon do `unload` pode chegar sem frame). O bloqueio vai para os mesmos ouvintes do motor, como `trackers`.
- `infrastructure/electron/appearance.ts`: `hyperlinkAuditingEnabled=false` no `blink-settings`.

## 7. Privacidade, segurança e recursos

- **Privacidade:** menos pedidos que entregam o que o usuário clicou e onde estava.
- **Memória/CPU:** zero; uma comparação de domínio só nos pedidos `ping` e `cspReport`.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-02, CA-03 (regra) | `domain/blocker/cross-site-reports.test.ts` |
| Unitário | `hyperlinkAuditingEnabled=false` na opção do Chromium | `infrastructure/electron/appearance.test.ts` |
| E2E | CA-01 a CA-03 com um servidor que anota os pedidos | `tests/e2e/cross-site-reports.spec.ts` |

## 11. Homologação

- [ ] No Windows, num site de notícias, conferir no painel "Quem te segue" que nada quebrou e que o contador de rastreadores subiu
- **Homologado por / data:**

## Histórico

- 2026-11-29 — Implementado a pedido do Matheus (item 4 da 3ª rodada).
