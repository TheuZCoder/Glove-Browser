# FEAT-131 — Contadores vão à interface uma vez por segundo

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/131-contadores-uma-vez-por-segundo` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02 (de `docs/spec/01-requisitos.md`) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 (rotina diária de RAM e CPU) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de RAM e CPU · 2026-12-04 |

## 1. Problema

Uma página com anúncios que giram ou rastreadores que pedem sem parar gera bloqueios o tempo todo. Cada bloqueio agenda um envio do estado da janela para a interface, e o `StatePublisher` mandava até 4 por segundo (urgência `background`, 250 ms, FEAT-001 CA-07). Cada envio leva o estado de todas as abas e redesenha a interface só para trocar o número do escudo. Com 30 abas e uma página pedindo 20 rastreadores por segundo, a interface gastava ~440 ms de CPU a cada 20 s, e o processo principal ~520 ms.

## 2. Objetivo e fora de escopo

**Objetivo:** contadores que mudam em rajada (bloqueios, bytes de download) chegam à interface no máximo uma vez por segundo, com menos CPU na interface e no processo principal.

**Fora de escopo:**
- Mudar o que vai em cada envio (estado parcial, diferenças) ou memorizar componentes do React: medido, sem ganho (seção 10).
- Mudar a pressa das interações (`interaction`, ~16 ms): abas, carregamento, endereço e cliques continuam em um quadro.

## 3. Histórias de usuário

- Como **usuário com muitas abas abertas**, quero que o contador de bloqueios não gaste processador redesenhando a interface 4 vezes por segundo, para o computador ficar livre para as páginas.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Os prazos de fábrica do `StatePublisher` | Chegam bloqueios a cada 2 ms por 3 s | No máximo 3 envios (1 por segundo) | unitário |
| CA-02 | Um envio de segundo plano agendado | O usuário faz algo (`interaction`) | O envio sai em 16 ms, como antes | unitário |
| CA-03 | 30 abas e a da frente pedindo 20 rastreadores por segundo | 20 s de medição sem ferramenta conectada | A CPU da interface cai na mediana de 3 rodadas, sem piorar a do principal | benchmark (manual) |

## 5. Comportamento e interface

**Fluxo principal**
1. Um bloqueio (ou bytes novos de um download) agenda um envio `background`.
2. Se já há envio agendado, nada muda; senão, o envio sai em até 1 s com o estado mais recente.
3. Qualquer mudança `interaction` antecipa o envio para ~16 ms, levando os contadores junto.

O número do escudo e o progresso dos downloads passam a atualizar até uma vez por segundo, em vez de quatro. O total é o mesmo; só chega em menos passos.

**Estados de erro:** não se aplica (nenhum caminho novo de erro).

**Acessibilidade:** nenhuma mudança. Menos trocas por segundo no número também incomodam menos o leitor de tela.

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `application` | `state-publisher.ts` (`DEFAULT_DELAYS.background` 250 → 1000 ms) | Agrupar envios de contadores |
| testes | `state-publisher.test.ts`, `tests/benchmark/blocked-burst.spec.ts` | CA-01, CA-02 e a medição |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não; igual em todas as janelas |
| Expõe algo novo à página web ou à UI via IPC? | Não; o mesmo canal, menos vezes |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Memória: nada. CPU: medida com `blocked-burst.spec.ts` (abaixo) |
| Algum dado pode ir para log? Qual? | Não |

**Medição** (contêiner Linux x64, 4 núcleos, Xvfb, build de produção, sem ferramenta conectada, 3 rodadas de cada):

```sh
npm run build && GLOVE_MEASURE=blocked-burst xvfb-run -a npx playwright test -c playwright.benchmark.config.ts blocked-burst
```

| Prazo do `background` | Principal (ms em 20 s) | Interface (ms em 20 s) |
|---|---|---|
| 250 ms (antes) | 540 / 520 / 460 (mediana 520) | 440 / 450 / 370 (mediana 440) |
| 500 ms | 500 / 480 / 550 (mediana 500) | 250 / 250 / 280 (mediana 250) |
| **1000 ms (adotado)** | 400 / 440 / 510 (mediana 440) | 170 / 160 / 190 (mediana 170) |

Sem a página de rastreadores, as mesmas 30 abas paradas gastam 20 ms no principal e 0 na interface: todo o custo acima vem dos bloqueios. Em cada rodada foram ~400 bloqueios.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | rajada com os prazos de fábrica | `src/main/application/state-publisher.test.ts` |
| CA-02 | interação antecipa o envio | `src/main/application/state-publisher.test.ts` |
| CA-03 | medição manual | `tests/benchmark/blocked-burst.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `application`: prazo do `background` em 1 s
- [x] Testes CA-01 e CA-02
- [x] Medição antes e depois (CA-03)
- [x] FEAT-001, `docs/benchmarks/README.md` e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Memorizar as abas na interface (`React.memo` + reaproveitar as abas iguais do estado anterior) resolveria? | Testado em 3 rodadas: interface 420 / 400 / 440 ms, igual a antes | Descartado: o JavaScript do React é pouco do custo; o grosso é o Chromium redesenhar e o IPC, que só caem com menos envios |
| 2 | 500 ms ou 1 s? | Medido acima | 1 s: o dobro do ganho, e um contador que sobe uma vez por segundo continua legível |

## 11. Homologação

- [ ] No Windows, abrir um site com muitos anúncios e ver o número do escudo subir (até uma vez por segundo)
- [ ] Baixar um arquivo grande e ver o progresso andar sem travar
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação, implementação e medição (rotina diária de RAM e CPU) |
