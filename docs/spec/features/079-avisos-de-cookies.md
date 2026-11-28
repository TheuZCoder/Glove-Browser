# FEAT-079 — Esconder avisos de cookies

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/079-avisos-de-cookies` |
| **Requisitos** | RF-ADB-09 (novo), RF-ADB-02 |
| **Pilar principal** | Bloqueador |
| **Fase do TODO** | Fase 13 |
| **ADRs relacionados** | ADR-0003, ADR-0005 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Quase todo site abre com um aviso de cookies que cobre a página. Para ler, o usuário clica no botão mais fácil, que costuma ser "aceitar tudo", e o site passa a rastreá-lo com permissão.

## 2. Objetivo e fora de escopo

**Objetivo:** o motor de bloqueio passa a usar também a lista "Cookie Notices" do uBlock Origin (`annoyances-cookies.txt`). Nos sites dela, o aviso some ou é recusado por um scriptlet, e a rolagem da página volta. O Glove nunca clica em "aceitar": sem resposta, o site fica sem consentimento.

**Fora de escopo:**
- A lista "EasyList Cookie", com regras genéricas para o resto da web: medida com +4 a +7 MB (ver §7). Quem quiser pode adicioná-la em "Listas personalizadas" (FEAT-032).
- Responder ao CMP pela API do IAB (TCF) ou "Consent-O-Matic": mais código residente em toda página.
- Interruptor próprio: a exceção por site (FEAT-002) já desliga tudo o que é cosmético naquele site.

## 3. Histórias de usuário

- Como **pessoa que lê notícias**, quero abrir o artigo sem fechar um aviso de cookies em cada site.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Um site com regra na lista (`kamada.com###cookieAlert`) | A página abre | O aviso não aparece, sem clique | E2E |
| CA-02 | As listas do motor principal | O Glove baixa ou o instalador embute as listas | Elas são as de anúncios e rastreadores mais a de avisos de cookies do uBlock, sem a EasyList Cookie | unitário |
| CA-03 | Um site em exceção | A página abre | O aviso aparece, como o resto do que é cosmético | manual (mesmo caminho do FEAT-002) |

## 5. Comportamento e interface

Sem interface nova. A lista entra no mesmo motor e na mesma atualização diária das outras (FEAT-003), do mesmo host já documentado no ADR-0005 (`raw.githubusercontent.com`). Quem atualiza o Glove recebe as regras junto com as listas embutidas do instalador novo, que vencem o cache antigo por serem mais recentes.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `infrastructure` | `blocker/filter-lists.ts` (novo), `blocker/ghostery-blocker.ts` | `MAIN_FILTER_LISTS`: as listas do motor principal, num lugar só |
| build | `scripts/build-filter-engines.mjs` | As mesmas listas no instalador |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Um arquivo a mais no download diário das listas, do mesmo host e com o mesmo interruptor (ADR-0005) |
| Grava algo em disco? Como se comporta no modo privado? | O motor em cache fica 0,33 MB maior. Igual em todas as janelas |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Benchmark FEAT-037 (Linux, nuvem, 2026-11-28), abaixo |
| Algum dado pode ir para log? Qual? | Nenhum |

| Cenário | Base (2 execuções) | + uBlock Cookie Notices | + uBlock e EasyList Cookie |
|---|---|---|---|
| Motor serializado | 6,86 MB | 7,19 MB | 8,72 MB |
| 1 aba (nova guia) | 330,3 · 333,0 MB | 332,6 MB | 335,5 MB |
| 10 abas carregadas | 452,2 · 450,5 MB | 452,4 MB | 455,7 MB |
| 10 abas, 9 suspensas | 348,2 · 346,6 MB | 346,2 MB | 349,8 MB |
| 30 abas carregadas | 696,8 · 696,2 MB | 695,0 MB | 703,4 MB |

Com a lista do uBlock, a diferença fica dentro do ruído entre duas execuções da base. Com a EasyList Cookie, passa de +3 a +7 MB, por isso ela ficou de fora (prioridade de RAM).

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02 | As listas do motor principal | `src/main/infrastructure/blocker/filter-lists.test.ts` |
| CA-01 | `kamada.com` aponta para um servidor HTTPS local; o aviso fica com `display: none` | `tests/e2e/cookie-notices.spec.ts` |

A página do teste usa `<!doctype html>`. Em modo quirks, o Chromium não casa um id com maiúsculas (`#cookieAlert`) com o CSS injetado no início do documento. Os sites de verdade declaram o doctype.

## 9. Tarefas

- [x] `MAIN_FILTER_LISTS` no app e no script do instalador
- [x] Medição de RAM com e sem as listas
- [x] Testes
- [x] Requisito RF-ADB-09, README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quais listas? | uBlock · uBlock + EasyList Cookie | Só a do uBlock: custo dentro do ruído, e os scriptlets dela recusam o consentimento nos sites grandes (YouTube, Facebook, Google). A EasyList custa +3 a +7 MB |
| 2 | O `trusted-click-element` do uBlock roda no Ghostery? | — | Verificar na homologação no `consent.youtube.com` |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sites europeus com aviso (ex.: um jornal alemão) e `consent.youtube.com` numa janela nova
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, medição, implementação e testes |
