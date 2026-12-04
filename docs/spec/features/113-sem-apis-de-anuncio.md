# FEAT-113 — Sem as APIs de anúncio do Chromium

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/113-sem-apis-de-anuncio` |
| **Requisitos** | RF-PRV-29 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 20 (item 4 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | ADR-0011 |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

O Chromium traz as APIs do "Privacy Sandbox" feitas para anúncio por interesse: Topics (`document.browsingTopics`), Protected Audience (`navigator.joinAdInterestGroup`, `runAdAuction` e parentes) e os quadros cercados (`<fencedframe>`) que mostram o anúncio vencedor. Conferido no Electron 45.5: todas existem nas páginas do Glove, e `joinAdInterestGroup` aceita o pedido sem erro. Nada no Glove precisa delas.

## 2. Objetivo e fora de escopo

**Objetivo:** nenhuma dessas APIs aparece em página nenhuma, em qualquer janela, sem opção para ligar.

**Fora de escopo:**
- FedCM (`IdentityCredential`): alguns logins ("Entrar com o Google" sem pop-up) usam; fica como está.
- Shared Storage, Attribution Reporting e Private Aggregation: já não existem no Electron 45.5 (conferido).

## 4. Critérios de aceite

- **CA-01** — Numa página em contexto seguro, `browsingTopics`, `joinAdInterestGroup`, `runAdAuction` e `HTMLFencedFrameElement` não existem na janela normal.
- **CA-02** — Idem na janela privada (vale para o processo todo).

## 6. Design técnico

- `infrastructure/electron/ad-apis.ts`: `disableAdApis` põe `--disable-features=BrowsingTopics,InterestGroupStorage,AdInterestGroupAPI,Fledge,FencedFrames`. Só a combinação inteira tira todas (testado uma a uma).
- `index.ts` chama **no primeiro ciclo** do script, antes do `await` das preferências. Conferido: a mesma opção posta 50 ms depois é ignorada sem aviso, porque o Electron monta a lista de funções do Chromium logo após o primeiro ciclo. As outras opções do `hardenApp` são lidas mais tarde e continuam onde estão.
- O Chromium guarda só a última `--disable-features`: qualquer função desligada no futuro entra na mesma lista.

## 7. Privacidade, segurança e recursos

- **Privacidade:** nenhum site usa o navegador para leilão de anúncio ou para guardar "interesses".
- **Segurança:** menos código que a página pode chamar.
- **Memória/CPU:** zero (o armazenamento de grupos de interesse nem é criado).

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | A opção e a lista; FedCM fora | `infrastructure/electron/ad-apis.test.ts` |
| E2E | CA-01, CA-02 (página em `127.0.0.1`, contexto seguro) | `tests/e2e/ad-apis.spec.ts` |

## 11. Homologação

- [ ] No Windows, abrir um site de notícias e um login com Google: nada quebra
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 4 da 4ª rodada).
