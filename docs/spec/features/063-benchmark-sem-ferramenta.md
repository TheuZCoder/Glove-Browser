# FEAT-063 — Benchmark sem a ferramenta de teste conectada

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/063-benchmark-sem-ferramenta` |
| **Requisitos** | RNF-PERF-01 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 8 (Menos RAM) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

O benchmark (FEAT-037) abre o Glove pelo Playwright, que liga o DevTools (`--remote-debugging-port`) e o inspetor do Node (`--inspect`). Com o DevTools conectado, o Chromium trata toda aba como visível: as abas de fundo continuam desenhando, e um comparativo de vídeo de 2026-11-27 deu 615 MB e 91% de CPU, quando o Glove de verdade gasta 534 MB e 49%. O benchmark media outro navegador.

## 2. Objetivo e fora de escopo

**Objetivo:** `npm run benchmark` abre o Glove como o usuário abre, sem DevTools nem inspetor, e mede os mesmos 8 cenários. A linha de base em `docs/benchmarks/` é refeita assim.

**Fora de escopo:**
- Os testes E2E continuam no Playwright: eles conferem comportamento, não medem recursos.
- Novos cenários (sites reais, vídeo): continuam fora, como na FEAT-037.

## 3. Histórias de usuário

- Como **desenvolvedor do Glove**, quero **que o benchmark meça o Glove sem ferramenta conectada** para **decidir melhorias de leveza com os números que o usuário vê**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | build de produção | roda `npm run benchmark` | nenhum processo do Glove recebe `--remote-debugging-port` nem `--inspect`; os 8 cenários são medidos | manual (o próprio benchmark) |
| CA-02 | 10 abas abertas pelo benchmark | uma aba está em segundo plano | `document.visibilityState` dela é `hidden`, como no uso normal | manual |
| CA-03 | a sonda do benchmark | alguém conecta no soquete sem o segredo | o pedido é recusado | manual |
| CA-04 | os cenários da FEAT-037 | rodam | as regras puras (`benchmark-report.ts`) e os testes unitários dela não mudam | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O benchmark abre o Electron com `-r tests/fixtures/benchmark-probe.cjs`, um perfil novo, um segredo aleatório e um arquivo onde a sonda escreve a porta.
2. No primeiro `require('electron')` do Glove, a sonda abre um soquete em `127.0.0.1` e escreve a porta.
3. O benchmark manda funções em texto, que rodam no processo principal com o módulo `electron` (o mesmo que o `app.evaluate` do Playwright fazia). A UI é comandada por `executeJavaScript` no mundo principal dela, pela mesma `window.glove`.
4. No fim, a sonda pede `app.quit()`; se o Glove não sair em 15 s, o processo é morto.

**Estados de erro**
| Situação | O que aparece | Log |
|---|---|---|
| A sonda não abre em 15 s | o cenário falha com "Tempo esgotado esperando o Glove." | nenhum |
| Uma função falha no processo principal | o cenário falha com a mensagem dela | nenhum |

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| testes | `tests/fixtures/benchmark-probe.cjs` | Gancho `-r`: soquete local com segredo, roda as funções no processo principal |
| testes | `tests/benchmark/unattached-glove.ts` | Abre o Glove, fala com a sonda, espera a UI, fecha |
| testes | `tests/benchmark/resources.spec.ts` | Os mesmos cenários, sobre `UnattachedGlove` |

Nada muda em `src/`: a sonda só existe quando o benchmark a carrega.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Não. O soquete escuta só em `127.0.0.1`, só durante o benchmark. |
| Grava algo em disco? | Um arquivo temporário com a porta, apagado logo depois. |
| Expõe algo novo à página ou à UI? | Não. A sonda roda código só para quem tem o segredo, que é gerado a cada abertura e passa por variável de ambiente. Fora do benchmark ela não é carregada. |
| Pede permissão sensível? | Não. |
| Impacto de memória/CPU | Nenhum no Glove. O benchmark passa a medir menos memória porque o DevTools e o inspetor saíram (abaixo). |
| Algum dado vai para log? | Não. |

**Linha de base nova (2026-11-27, mesma máquina de nuvem), com e sem ferramenta:**

| Cenário | Com Playwright | Sem ferramenta |
|---|---:|---:|
| Partida | 441 ms | 417 ms |
| 1 aba | 342,6 MB | 311,4 MB |
| 10 abas | 484 MB | 429,3 MB |
| CPU ociosa, 10 abas | 0,1% | 0,4% |
| Despertares, 10 abas | 3 /s | 12 /s |
| 10 abas, 9 suspensas | 359 MB | 324,5 MB |
| 30 abas | 759,9 MB | 677,1 MB |
| Carga de JavaScript | 113 ms | 111 ms |

A memória caiu de 31 a 83 MB só por tirar a ferramenta. Os despertares subiram: sem o DevTools, cada aba de fundo acorda 1 vez por segundo (o ritmo do Chromium para abas ocultas), e isso não aparecia antes.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | o próprio benchmark, duas execuções seguidas (diferença abaixo de 1% na memória) | `tests/benchmark/resources.spec.ts` |
| CA-04 | testes unitários existentes | `tests/benchmark/benchmark-report.test.ts` |

## 9. Tarefas

- [x] Spec
- [x] Sonda `-r` e `UnattachedGlove`
- [x] Cenários migrados
- [x] Linha de base refeita e `docs/benchmarks/README.md` atualizado

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como rodar código no processo principal sem DevTools? | `-r` com soquete local · variável de teste no código do Glove | `-r`: nada de teste entra em `src/` |

## 11. Homologação

- [ ] Rodar `npm run benchmark` no Windows

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-27 | Criação, aprovada pelo Matheus na análise de RAM (proposta 3) |
