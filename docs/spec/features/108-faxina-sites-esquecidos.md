# FEAT-108 — Faxina de sites esquecidos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/108-faxina-sites-esquecidos` |
| **Requisitos** | RF-PRV-28 (novo), RF-DAT-05, FEAT-046 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 19 (item 7 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | ADR-0012 |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

Um site aberto uma vez deixa cookies, armazenamento e cache para sempre. Um rastreador que o usuário encontrou há meses ainda tem um identificador guardado, e o disco enche de dados que ninguém usa.

## 2. Objetivo e fora de escopo

**Objetivo:** uma vez por dia, apagar cookies, dados (localStorage, IndexedDB, service workers etc.) e cache de cada site das janelas normais que o usuário não visita há mais do prazo. Prazo em Configurações > Limpar ao sair: 7, 30 ou 90 dias, ou nunca. **Padrão: 90 dias**, ligado, porque privacidade é o padrão do Glove; 90 dias quase nunca pega um site que a pessoa usa.

Nunca saem: os sites mantidos do "Limpar ao sair" (FEAT-046), os sites em modo cofre (FEAT-060), os sites dos favoritos e os das abas normais abertas.

**Fora de escopo:**
- Janelas privadas: já apagam tudo ao fechar.
- Sites que só guardaram armazenamento, sem cookie e sem visita registrada: o Electron não lista as origens com dados. Todo site visitado depois desta versão entra na conta.
- Apagar o histórico do site: a faxina mexe só nos dados que o site guarda.

## 4. Critérios de aceite

- **CA-01** — Site sem visita há mais do prazo perde cookies, dados e cache; a conta "N sites esquecidos foram limpos este mês" sobe.
- **CA-02** — Site mantido, em modo cofre, dos favoritos ou de aba normal aberta não sai.
- **CA-03** — Site com cookies e sem visita registrada (de antes desta versão) começa a contar no dia em que a faxina o vê, nunca sai na hora.
- **CA-04** — Em "Nunca", nada sai.
- **CA-05** — A visita grava só o domínio registrável e o dia, num arquivo à parte do histórico; "Limpar dados de navegação" apaga também essas visitas.

## 6. Design técnico

- `domain/forgotten-sites`: `dayOf`, `monthOf` e `forgottenSites` (no máximo 100 sites por faxina, os mais antigos primeiro).
- `infrastructure/storage/sqlite-site-visits-repository.ts`: `site-visits.sqlite` com `visits(site, last_day)` e `cleanups(month, sites)`; só o mês corrente fica.
- `application/forgotten-site-cleanup.ts`: `cleanForgottenSites` apaga um site por vez com o mesmo limpador do FEAT-023 e conta no mês. O site que falha fica para o dia seguinte.
- `composition/site-data.ts`: junta o limpador das janelas normais e a faxina. A primeira roda 2 minutos depois de abrir, depois a cada 24 horas (temporizador `unref`).
- `composition/tab-manager-factory.ts`: toda visita de janela normal grava o dia, mesmo se o histórico não abriu; o site em modo cofre não grava.
- Preferência `forgetSitesAfter` (7, 30, 90 ou `null`).
- `index.ts` ficou no limite de linhas: a abertura do histórico e dos favoritos foi para `composition/storage.ts` e o DoH para `infrastructure/electron/secure-dns.ts`.

## 7. Privacidade, segurança e recursos

- **Dados:** domínio e dia por site, nunca endereço nem hora. Nada sai do computador.
- **Memória/CPU:** zero em repouso; uma faxina por dia lê a lista de cookies e apaga poucos sites, um por vez.
- **Risco:** perder o login de um site usado a cada mais de 90 dias. Os favoritos e a lista de mantidos protegem os que importam.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Prazo, mantidos, lote | `domain/forgotten-sites/forgotten-sites.test.ts` |
| Unitário | CA-01 a CA-04, falha num site | `application/forgotten-site-cleanup.test.ts` |
| Unitário | Gravar, reabrir, mês, limpar, arquivo estragado | `infrastructure/storage/sqlite-site-visits-repository.test.ts` |
| E2E | CA-01, CA-02 (favorito), CA-04 | `tests/e2e/forgotten-sites.spec.ts` |

No E2E, `--glove-test-forgotten-sites-ms` adianta a primeira faxina e `--glove-test-days-ahead` adianta o relógio dela; nenhuma das duas vale no app empacotado.

## 11. Homologação

- [ ] No Windows, ver a seção Limpar ao sair com "Depois de 90 dias" marcado
- [ ] Trocar para 7 dias, esperar uma semana sem abrir um site de teste e conferir que o login dele saiu e o dos favoritos ficou
- **Homologado por / data:**
