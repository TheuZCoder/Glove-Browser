# FEAT-037 — Benchmark de recursos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/037-benchmark-de-recursos` |
| **Requisitos** | RNF-PERF-01 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 1 (Medição) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-24 |

## 1. Problema

O Glove quer ser o navegador mais leve, mas não há números: não dá para saber se uma mudança deixou o navegador mais leve ou mais pesado, nem onde está a memória.

## 2. Objetivo e fora de escopo

**Objetivo:** `npm run benchmark` mede, no build de produção, a partida e a memória com 1, 10 e 30 abas, a memória com 10 abas e 9 suspensas, e a CPU e os despertares com 10 abas ociosas, e o tempo de uma carga de JavaScript na página. Gera um relatório em JSON e Markdown e, se receber uma linha de base, falha quando algum cenário piora mais de 10%. A primeira linha de base fica em `docs/benchmarks/`.

**Fora de escopo:**
- Rodar na CI: os números dependem da máquina e o Actions do repositório está parado. Fica para quando houver um runner estável.
- Sites reais e páginas pesadas: o benchmark mede o custo do navegador, não o da web.
- Partida com o cache de disco do sistema frio.

## 3. Histórias de usuário

- Como **desenvolvedor do Glove**, quero **medir memória e CPU antes e depois de uma mudança** para **provar que ela deixou o navegador mais leve, ou ver que piorou**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | build de produção e listas de filtros geradas | roda `npm run benchmark` | mede os 8 cenários sem acessar a internet e grava `out/benchmark/report.{json,md}` | manual (o próprio benchmark) |
| CA-02 | vários processos do Glove | soma a memória | usa PSS no Linux e memória privada no Windows, não o RSS somado | unitário |
| CA-03 | duas leituras de CPU com 10 s entre elas | calcula a CPU ociosa | converte os segundos gastos em % de um núcleo, só com os processos presentes nas duas | unitário |
| CA-04 | `GLOVE_BENCHMARK_BASELINE` aponta para um relatório anterior | um cenário piora mais de 10% (acima do ruído) | o benchmark falha e lista o cenário, o antes e o depois | unitário + manual |
| CA-05 | sem `resources/filters/` | roda o benchmark | falha avisando para rodar `npm run filters:build` | manual |

## 5. Comportamento e interface

Sem interface no navegador. Ferramenta de desenvolvimento: `npm run benchmark`. O método está em `docs/benchmarks/README.md`.

**Estados de erro**
| Situação | O que aparece | Log |
|---|---|---|
| Listas de filtros não geradas | erro pedindo `npm run filters:build` | — |
| Regressão acima de 10% | erro com cada cenário que piorou | — |

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `tests/benchmark` | `benchmark-report.ts` (+ teste) | Regras puras: somar processos, mediana, CPU entre leituras, regressões, tabela |
| `tests/benchmark` | `resources.spec.ts` | Cenários no Electron real, leitura de PSS em `/proc` |
| `tests/e2e` | `glove-app.ts` | `gloveLaunchOptions` extraído para o benchmark medir a partida sem a espera do `launchGlove` |
| raiz | `playwright.benchmark.config.ts`, `package.json`, `vitest.config.ts`, `tsconfig.node.json` | Script `benchmark` separado da suíte E2E |

Nenhum código do app muda.

### 6.4 Dependências novas

Nenhuma. Usa o Playwright que já está nas dependências de desenvolvimento.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. As páginas são locais e todo host fora de `*.test` falha (`--host-resolver-rules`). |
| Grava algo em disco? | Só o relatório em `out/benchmark/` (fora do Git) e perfis temporários apagados no fim. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Nenhum no app: só roda no desenvolvimento. |
| Algum dado pode ir para log? | Só os números do relatório. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02 | `measure` soma e separa por tipo | `tests/benchmark/benchmark-report.test.ts` |
| CA-03 | `measureIdle` | `tests/benchmark/benchmark-report.test.ts` |
| CA-04 | `findRegressions`; e manual com uma linha de base falsa (falhou com `one-tab: 200 → 339.4 (+70%)`) | `tests/benchmark/benchmark-report.test.ts` |
| CA-01, CA-05 | execução do benchmark | `tests/benchmark/resources.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] Regras puras com testes
- [x] Cenários no Electron
- [x] Linha de base em `docs/benchmarks/`
- [x] TODO atualizado

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Memória somada | RSS · PSS/privada | PSS no Linux, privada no Windows: RSS conta as bibliotecas compartilhadas várias vezes |
| 2 | As metas de `00-visao.md` (250 MB com 1 aba; suspensas ≤ 40% do total) | manter · recalibrar | Em aberto. A linha de base mostra 339 MB e 76%; a segunda meta compara com o total, que inclui o custo fixo, e devia olhar o custo por aba |

## 11. Homologação

- [ ] Rodar `npm run benchmark` no Windows e no Linux com tela e guardar as linhas de base de cada um
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-24 | Criação, com a primeira linha de base |
| 2026-11-24 | `GLOVE_BENCHMARK_ARGS` para medir opções do Chromium, cenário de carga de JavaScript e registro das ideias medidas e descartadas |
