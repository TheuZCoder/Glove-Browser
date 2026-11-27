# FEAT-064 — Um processo por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/064-um-processo-por-site` |
| **Requisitos** | RF-RES-11 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 9 (Menos RAM) |
| **ADRs relacionados** | ADR-0007 (suspensão), nenhum novo |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

Cada aba nova ganha um processo de página próprio, mesmo quando outra aba já mostra o mesmo site. Quem abre várias abas do mesmo site (e-mail, documentos, um fórum) paga o custo base de um processo do Chromium por aba.

## 2. Objetivo e fora de escopo

**Objetivo:** abas do mesmo site, na mesma sessão, dividem um processo (`--process-per-site` do Chromium). Medido em 2026-11-27, com 10 abas do mesmo site: 608 → 508 MB (−100 MB, −16%) com a opção na linha de comando, e 489 MB com o build desta branch.

**Fora de escopo:**
- Juntar sites diferentes num processo (`--renderer-process-limit`, sem site isolation): sacrificaria isolamento, o que o projeto proíbe.
- Mudar o tempo de suspensão do perfil Equilibrado (proposta 2 da análise; o Matheus escolheu manter 30 min).

## 3. Histórias de usuário

- Como **quem abre muitas abas do mesmo site**, quero **que elas não custem um processo inteiro cada** para **o computador ter memória sobrando**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | duas abas do mesmo site na janela normal | as duas carregam | estão no mesmo processo | E2E |
| CA-02 | uma aba de outro site | carrega | fica num processo separado | E2E |
| CA-03 | o mesmo site numa janela privada (ou Tor) | carrega | fica num processo separado da janela normal | E2E |
| CA-04 | duas abas do mesmo site no mesmo processo, uma tocando áudio | o orçamento de CPU (FEAT-053) mede o processo acima do limite | nenhuma das duas é freada | unitário |
| CA-05 | abas que dividem processo | o gerenciador de tarefas (FEAT-031) abre | mostra que o processo é dividido (já existia: `sharedProcess`) | E2E existente |

## 5. Comportamento e interface

Nada muda na interface. O processo de uma aba nova é escolhido pelo Chromium: se a sessão já tem um processo daquele site, a aba entra nele.

**Efeitos colaterais conhecidos**
| Situação | O que o usuário vê |
|---|---|
| Uma aba do site trava ou o processo cai | As outras abas do mesmo site travam ou mostram a página de falha junto (cada uma com "Recarregar", como hoje) |
| Uma aba do site gasta muita CPU | As vizinhas do mesmo site ficam lentas junto, e o freio da FEAT-053 vale para o processo todo |
| Suspender uma aba que divide processo | Libera menos memória: o processo continua para as outras abas do site |

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `resources/cpu-budget.ts` (`shareAudioByProcess`) | Uma aba com áudio protege as vizinhas do mesmo processo |
| `infrastructure` | `electron/process-model.ts`, `electron/app-hardening.ts` | Liga `process-per-site` antes de `whenReady`, com as outras opções globais |
| composição | `composition/cpu-budget.ts` | Lê o PID de cada aba |

**Por que o isolamento não muda:** site isolation continua valendo, então duas páginas de sites diferentes nunca dividem processo. O processo por site é chaveado pela sessão do Chromium (`BrowserContext`); a janela privada, o Tor e a sessão normal são partições diferentes, então nunca dividem (CA-03). Duas abas do mesmo site já podiam dividir processo antes, quando uma abria a outra.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou à UI? | Não. Páginas do mesmo site já podiam se alcançar (mesma origem, mesmos cookies). |
| Pede permissão sensível? | Não. |
| Impacto de memória/CPU | −100 MB com 10 abas do mesmo site; nenhum com sites diferentes. O benchmark padrão abre sites diferentes, então não muda. |
| Algum dado vai para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..03 | PIDs das páginas | `tests/e2e/process-per-site.spec.ts` |
| CA-04 | `shareAudioByProcess` | `src/main/domain/resources/cpu-budget.test.ts` |
| opção ligada | `shareProcessPerSite` | `src/main/infrastructure/electron/process-model.test.ts` |
| CA-05 | gerenciador de tarefas | `tests/e2e/task-manager.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] Opção do Chromium
- [x] Orçamento de CPU ciente do processo dividido
- [x] Testes
- [x] Requisito RF-RES-11 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Limitar quantas abas dividem um processo? | `ProcessPerSiteUpToMainFrameThreshold` · sem limite | Sem limite: a versão limitada não teve efeito no Electron 45 (medido) |

## 11. Homologação

- [ ] Testado no Windows com vários e-mails ou documentos abertos
- [ ] Sem regressão no benchmark

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-27 | Criação, aprovada pelo Matheus na análise de RAM (proposta 1) |
