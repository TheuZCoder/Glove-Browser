# FEAT-041 — Suspensão de abas sem varredura

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/041-suspensao-sem-varredura` |
| **Requisitos** | RF-RES-01, RF-RES-02, RF-RES-03, RNF de CPU em repouso |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0007 (suspensão de abas) |
| **Autor / data** | Glove · 2026-11-24 |

## 1. Problema

A suspensão de abas (FEAT-007) acordava o processo principal a cada minuto e percorria todas as abas de todas as janelas, mesmo quando nada podia ser suspenso: perfil Desempenho, uma aba só ou só novas guias. Além disso, a aba saía com até um minuto de atraso.

## 2. Objetivo e fora de escopo

**Objetivo:** um único temporizador, armado para o prazo mais próximo entre todas as abas. Sem prazo, nenhum temporizador. As regras de quem pode ser suspensa não mudam.

**Fora de escopo:**
- Mudar os prazos dos perfis (D-21) ou as exceções (RF-RES-02).
- Outros temporizadores do processo principal (listas de filtros, atualização).

## 3. Histórias de usuário

- Como **usuário com o perfil Desempenho ou uma aba só**, quero que o navegador não acorde à toa, para gastar o mínimo de CPU e bateria.
- Como **usuário no perfil Economia**, quero que a aba saia da memória na hora certa, e não até um minuto depois.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | nenhuma aba pode ser suspensa (perfil Desempenho, só a aba ativa, só novas guias ou páginas de erro) | o navegador fica parado | nenhum temporizador de suspensão fica armado | unitário |
| CA-02 | abas em segundo plano em várias janelas | o prazo da mais antiga chega | um só temporizador dispara nesse momento, suspende e é rearmado para o próximo prazo | unitário + E2E (FEAT-007) |
| CA-03 | o usuário troca o perfil de recursos | a troca é salva | o prazo é recalculado; no Desempenho o temporizador para | unitário |
| CA-04 | aba vencida tocando áudio, em chamada ou carregando | o prazo chega | ela não sai e é conferida de novo um minuto depois, porque o áudio e a câmera não avisam quando param | unitário |

## 5. Comportamento e interface

Sem mudança visível: as mesmas abas saem da memória, só que na hora certa.

**Fluxo principal**
1. Toda mudança de aba (abrir, ativar, carregar, fechar, trocar de página) e a troca de perfil pedem uma nova conta do próximo prazo. Várias mudanças seguidas viram uma conta só (microtarefa).
2. A conta é o menor `inactiveSince + limite` entre as abas que não são a ativa e têm página. Se esse prazo não mudou, o temporizador fica como está.
3. Quando o temporizador dispara, todas as janelas suspendem o que venceu, e a conta é refeita.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Falha ao suspender uma aba | A aba continua aberta | "Glove: falha ao suspender abas." com o erro; nova tentativa só um minuto depois |

**Acessibilidade:** não se aplica.

**Textos:** nenhum.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `resources/tab-suspension.ts` | `nextSuspensionAt`: o próximo prazo, com as mesmas regras de `selectTabsToSuspend` |
| `application` | `suspension-scheduler.ts` (novo), `tab-manager.ts` | O agendador de temporizador único; a aba informa o próprio prazo |
| `infrastructure` | `nodeOneShotTimer` (`setTimeout` com `unref`) | O temporizador de verdade |
| `main` | `index.ts` | Troca o `setInterval` de um minuto pelo agendador; as janelas e a troca de perfil chamam `reschedule` |

Proteções contra laço: depois de cada disparo, espera no mínimo 1 s; depois de uma falha, 1 min.

### 6.3 Dados persistidos

Nenhum.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não; o modo privado é igual |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Sem aba a suspender, zero despertares do processo principal por causa da suspensão (antes, 1 por minuto e uma volta em todas as abas). O ganho em CPU é pequeno em números absolutos; o benchmark (FEAT-037) continua sem regressão |
| Algum dado pode ir para log? Qual? | Só o erro de uma suspensão que falhou, como antes |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04 | `nextSuspensionAt` | `src/main/domain/resources/tab-suspension.test.ts` |
| CA-01, CA-02, CA-03 e as proteções | `SuspensionScheduler` com relógio falso | `src/main/application/suspension-scheduler.test.ts` |
| CA-02 | prazo informado pela aba | `src/main/application/tab-manager.test.ts` |
| CA-02 | suspensão real nas janelas | `tests/e2e/tab-suspension.spec.ts` (FEAT-007, sem mudança) |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `nextSuspensionAt`
- [x] `application`: `SuspensionScheduler` e `TabManager.nextSuspensionAt`
- [x] `main`: troca do `setInterval`
- [x] Testes dos critérios de aceite
- [x] TODO atualizado

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como saber que o áudio ou a câmera pararam? | eventos do Electron · nova conferência periódica só para essas abas | Nova conferência a cada minuto, só enquanto houver aba vencida e impedida. Mais simples, e o custo só existe nesse caso |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
