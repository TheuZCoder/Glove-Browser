# FEAT-045 — Suspensão sob pressão de memória

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/045-pressao-de-memoria` |
| **Requisitos** | RF-RES-07 (novo), RF-RES-01, RF-RES-02, RF-RES-03 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | ADR-0007 (suspensão de abas), D-21 |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

O perfil Desempenho promete suspender "só sob pressão de memória" (D-21), mas nada olha a memória do sistema. Com pouca RAM livre, o Glove mantém todas as abas abertas até o sistema começar a usar swap ou a matar processos.

## 2. Objetivo e fora de escopo

**Objetivo:** com pouca RAM livre no sistema, o Glove solta as abas de fundo, uma por vez, da que está há mais tempo no fundo para a mais nova, em qualquer perfil.

**Fora de escopo:**
- Medir a memória de cada aba para escolher a mais pesada. Isso custaria uma leitura por processo a cada conferência; a mais antiga no fundo é a que o usuário menos deve sentir falta.
- Aviso na tela. A aba suspensa já aparece como suspensa (FEAT-007).

## 3. Histórias de usuário

- Como **usuário de um computador com pouca RAM**, quero **que o Glove libere memória quando o sistema aperta** para **o computador não travar**, mesmo no perfil Desempenho.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Nenhuma aba de fundo com página | Qualquer momento | Nada é conferido: nenhum temporizador, nenhuma leitura de memória | unitário |
| CA-02 | Abas de fundo e pouca RAM livre | A conferência roda | A aba de fundo mais antiga, entre todas as janelas, é suspensa; a próxima sai 5 s depois se ainda faltar memória; a ativa nunca | unitário · E2E |
| CA-03 | Memória sobrando | A conferência roda | Nenhuma aba sai; a próxima conferência é em 30 s | unitário |
| CA-04 | Aba no fundo há menos de 1 min, tocando áudio, em chamada, carregando ou que recusou sair | Pouca RAM | Ela não sai (RF-RES-02) | unitário |

"Pouca RAM livre": menos de 10% da RAM total, entre 512 MiB e 2 GiB. Um valor que o sistema não informou nunca conta como pressão.

## 5. Comportamento e interface

**Fluxo principal**
1. A cada mudança nas abas, o monitor confere, sem ler a memória, se existe alguma aba de fundo que possa sair. Se existe, arma um temporizador de 30 s; se não, desarma.
2. Quando o temporizador dispara, lê `process.getSystemMemoryInfo()`. Com pressão, suspende a aba de fundo mais antiga (pelo mesmo caminho do gerenciador de tarefas, que respeita o `beforeunload`) e confere de novo em 5 s.
3. A aba suspensa volta como qualquer outra ao ser ativada (FEAT-007).

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Falha ao ler a memória ou suspender | Nada | `Glove: falha ao suspender abas por falta de memória.` com o erro; a vigilância continua |

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `resources/memory-pressure.ts` (novo) | Limite de pressão, aba mais antiga que pode sair |
| `application` | `memory-pressure-monitor.ts` (novo), `tab-manager.ts` | Temporizador único para todas as janelas; `pressureCandidate()` |
| `composition` | `tab-suspension.ts` (novo), `test-switches.ts`, `index.ts` | Monta a suspensão por tempo e por memória (saiu de `index.ts`); opção de teste `--glove-test-memory-pressure-ms` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Vale para todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Uma leitura da memória do sistema a cada 30 s, só enquanto existe aba de fundo que possa sair; com uma aba só, nada roda. O temporizador tem `unref`. O ganho é a memória das abas soltas. |
| Algum dado pode ir para log? Qual? | Só o erro, sem endereço. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-04 | Monitor com relógio e memória falsos | `src/main/application/memory-pressure-monitor.test.ts` |
| CA-02, CA-04 | Limite e escolha da aba | `src/main/domain/resources/memory-pressure.test.ts` |
| CA-04 | `pressureCandidate` do `TabManager` | `src/main/application/tab-manager.suspension.test.ts` |
| CA-02 | Três abas com a opção de teste: as duas de fundo saem, a ativa fica | `tests/e2e/memory-pressure.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `composition`
- [x] Testes dos critérios de aceite
- [x] Requisito RF-RES-07 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Qual aba sai primeiro | A mais antiga no fundo · A mais pesada | A mais antiga: medir cada processo custaria CPU a cada conferência |
| 2 | Vale para todos os perfis? | Só Desempenho · Todos | Todos: falta de memória é ruim em qualquer perfil |

## 11. Homologação

- [ ] Verificado em build de produção com pouca RAM livre
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
