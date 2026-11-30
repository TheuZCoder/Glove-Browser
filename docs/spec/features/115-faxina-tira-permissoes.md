# FEAT-115 — A faxina também tira permissões esquecidas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/115-faxina-tira-permissoes` |
| **Requisitos** | RF-PRV-31 (novo), RF-PRV-28, RF-PRM-03 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 20 (item 6 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

A faxina dos sites esquecidos (FEAT-108) apaga cookies, dados e cache de um site sem visita há mais do prazo, mas a decisão de permissão lembrada ("Sempre neste site" para câmera, microfone, localização, notificações) continua valendo. Um site esquecido, que pode até ter mudado de dono, liga a câmera com uma permissão de anos atrás.

## 2. Objetivo e fora de escopo

**Objetivo:** o site faxinado perde também as decisões lembradas; na próxima visita, o Glove pergunta de novo. O site que só tem uma decisão lembrada (sem cookie e sem visita registrada) começa a contar no dia da faxina, como os sites só com cookies.

**Fora de escopo:**
- Prazo próprio para permissões: vale o da faxina (Configurações > Limpar ao sair).
- Registro no diário de permissões (FEAT-062): o diário guarda usos, não decisões; a faxina já conta o site no relatório do mês.

## 4. Critérios de aceite

- **CA-01** — Dado um site com "Sempre neste site" e sem visita há mais do prazo, a faxina apaga a decisão, e o próximo pedido do site abre o diálogo.
- **CA-02** — Um site só com decisão lembrada começa a contar no dia da faxina e não sai nela.
- **CA-03** — Sites mantidos, em cofre, favoritos ou com aba aberta continuam com as decisões (as mesmas regras do FEAT-108).

## 6. Design técnico

- `application/forgotten-site-cleanup.ts`: recebe `permissions` (`sites` e `forgetSite`); junta os sites com decisão aos sites com cookies no "começa a contar hoje" e chama `forgetSite` depois do cache.
- `composition/site-data.ts`: liga ao `PermissionService` das janelas normais (o mesmo de "Limpar dados de navegação").

## 7. Privacidade, segurança e recursos

- **Privacidade e segurança:** nenhuma permissão sensível dura mais que o interesse do usuário no site.
- **Memória/CPU:** zero; a faxina já roda uma vez por dia.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01, CA-02; CA-03 pelas regras já testadas da faxina | `application/forgotten-site-cleanup.test.ts` |
| E2E | CA-01 com notificações, adiantando o relógio 100 dias | `tests/e2e/forgotten-sites.spec.ts` |

## 11. Homologação

- [ ] No Windows, com a faxina em 7 dias, dar "Sempre neste site" a um site de teste e conferir depois do prazo que ele pergunta de novo
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 6 da 4ª rodada).
