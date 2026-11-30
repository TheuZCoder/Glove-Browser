# FEAT-119 — Sites de golpe e malware, conferidos no computador

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/119-sites-perigosos` |
| **Requisitos** | RF-ADB-11 (novo), RF-NAV-09, RF-PRV-01 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 20 (item 7 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | [ADR-0021](../../adr/0021-lista-de-sites-perigosos-no-computador.md) (novo), ADR-0005 (nova linha) |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

O Glove não usa o Safe Browsing do Google, que manda endereços para fora. As listas do bloqueador pegam anúncios, rastreadores e a `badware` do uBlock, mas não os sites de golpe (banco falso, entrega, premiação) e de distribuição de malware, que mudam todo dia.

## 2. Objetivo e fora de escopo

**Objetivo:** página ou frame de um site das listas públicas do URLhaus (malware) e de phishing não abre. A página vira "Site perigoso", com "Sair deste site" (o botão em foco) e "Abrir mesmo assim". Nada sai do computador além do download das listas.

**Fora de escopo:**
- Exceção permanente por site: "Abrir mesmo assim" vale até fechar o Glove.
- Conferir imagens, scripts e outros pedidos: só páginas e frames pagam a consulta.
- Uma configuração própria: segue o interruptor "Atualizar listas automaticamente".

## 3. Medição (2026-11-30, listas do dia)

| Forma | Entradas | Memória | Montar | Carregar do disco | Consulta |
|---|---|---|---|---|---|
| Listas dentro do motor do Ghostery | 152 mil regras | +13,3 MB (5,2 → 18,5 MB) | +1,3 s | +27 ms | (no motor) |
| Índice próprio (escolhido, ADR-0021) | 154 750 | **1,18 MB** | 210 ms | 1 ms | 2 µs |

A estimativa da proposta (+0,3 a +1,5 MB) valia para listas pequenas; a do URLhaus tem hoje 112 mil endereços com caminho. Com o índice, as duas listas cabem no custo que a proposta previa só para uma.

## 4. Critérios de aceite

- **CA-01** — Página de um domínio da lista (ou subdomínio dele) mostra "Site perigoso" com o endereço, e "Sair deste site" fica em foco.
- **CA-02** — "Sair deste site" volta à página anterior; sem anterior, fecha a aba.
- **CA-03** — "Abrir mesmo assim" abre o site, e outras páginas dele também, até fechar o Glove.
- **CA-04** — Endereço da lista com caminho (`||host/arquivo.zip^`) barra só aquele arquivo, não o resto do site.
- **CA-05** — Frame de site da lista não carrega; imagens, scripts e o resto não são conferidos.
- **CA-06** — As listas atualizam no máximo uma vez a cada 24 h, só com "Atualizar listas automaticamente" ligado; sem rede ou com a lista quebrada, fica a anterior. Sem lista nenhuma, nada é barrado.
- **CA-07** — O download aparece em "O que o Glove enviou" como listas de filtros, e o teste de privacidade aceita o destino (ADR-0005).

## 6. Design técnico

- `domain/dangerous-sites/danger-index.ts`: linha da lista → chave (`h:domínio` ou `u:domínio/caminho`) → hash de 53 bits; vetor ordenado, busca binária. Para um endereço, confere o domínio e os de cima, e os prefixos do caminho (o `^` da lista casa com o fim ou uma `/`).
- `domain/dangerous-sites/danger-sources.ts`: endereços das listas e nome do arquivo, sem dependências (lido também pelo build e pelo `filters:build`).
- `application/dangerous-sites-service.ts`: carrega, atualiza com o prazo das listas de filtros, `isDangerous` e `allow`.
- `infrastructure/blocker/danger-lists.ts`: baixa as duas listas (até 64 MB cada), recusa lista com menos de 1 000 entradas, grava `dangerous-sites.bin` no perfil.
- `composition/dangerous-sites.ts`: escolhe perfil, instalador ou rede (`loadEngine`), e põe a conferência no `RequestGate` de cada sessão (`setDanger`, só `mainFrame` e `subFrame`).
- `TabLoader.loadError`: `ERR_BLOCKED_BY_CLIENT` de endereço da lista vira o tipo `dangerous`; `continueInsecure` libera o site.
- UI: `PageError` desenha "Site perigoso".
- `scripts/build-filter-engines.mjs` gera o índice para o instalador (Node com `--experimental-strip-types`).
- Avisos de licença: as duas listas (CC0/MIT).

## 7. Privacidade, segurança e recursos

- **Privacidade:** nenhum endereço visitado sai; o download é um GET sem identificador (ADR-0005, ADR-0021).
- **Segurança:** falso positivo é contornável na hora; colisão do hash ≈ 1 em 10⁹ por página aberta.
- **Memória/CPU:** +1,2 MB no processo principal; 2 µs por página ou frame aberto; 210 ms uma vez por dia para montar.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Chaves, subdomínio, caminho, IP, arquivo salvo | `domain/dangerous-sites/danger-index.test.ts` |
| Unitário | CA-03, CA-06 | `application/dangerous-sites-service.test.ts`, `infrastructure/blocker/danger-lists.test.ts` |
| Unitário | CA-05 | `infrastructure/electron/request-gate.test.ts` |
| Unitário | Tipo `dangerous` e "Abrir mesmo assim" | `application/tab-manager.navigation.test.ts` |
| Unitário | CA-07 | `domain/connections/connection-purpose.test.ts` |
| E2E | CA-01 a CA-04, com a lista de um arquivo do teste | `tests/e2e/dangerous-sites.spec.ts` |

## 11. Homologação

- [ ] No Windows, com a atualização das listas ligada, conferir que `dangerous-sites.bin` aparece no perfil depois de abrir
- [ ] Abrir um endereço atual do URLhaus ou do OpenPhish e ver "Site perigoso"
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 7 da 4ª rodada). Medição trocou o plano "listas no motor" por um índice próprio (ADR-0021).
