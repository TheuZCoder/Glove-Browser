# FEAT-017 — Reabrir aba fechada

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/017-reabrir-aba-fechada` |
| **Requisitos** | RF-NAV-06 |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | ADR-0007 (reusa o histórico guardado da suspensão de abas) |
| **Autor / data** | Glove · 2026-11-21 |

## 1. Problema

Fechar uma aba sem querer não tem volta: não há Ctrl+Shift+T.

## 2. Objetivo e fora de escopo

**Objetivo:** Ctrl+Shift+T reabre a última aba fechada da janela, no lugar em que estava e com o histórico de voltar e avançar.

**Fora de escopo:**
- Restaurar a sessão ao abrir o Glove (RF-NAV-05). Precisa gravar em disco e fica para depois do histórico (D-08).
- Reabrir janelas fechadas.
- Menu de "abas fechadas recentemente".

## 3. Histórias de usuário

- Como **usuário**, quero **desfazer o fechamento de uma aba**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma aba com página, fechada | Ctrl+Shift+T | ela volta ativa, na mesma posição, com título e endereço | unitário e E2E |
| CA-02 | a aba tinha histórico | depois de reabrir, Voltar | vai para a página anterior da aba | unitário e E2E |
| CA-03 | nenhuma aba fechada, ou só novas guias | Ctrl+Shift+T | nada acontece | unitário e E2E |
| CA-04 | várias abas fechadas | Ctrl+Shift+T várias vezes | voltam da mais recente para a mais antiga; até 25 por janela | unitário |
| CA-05 | uma aba suspensa (FEAT-007) | fechada e reaberta | volta com o histórico guardado | unitário |
| CA-06 | o limite de abas | Ctrl+Shift+T | nada acontece; a aba continua guardada para depois | unitário |

## 5. Comportamento e interface

1. Ao fechar uma aba com página, a janela guarda posição, título, endereço e histórico de navegação (o mesmo formato da suspensão).
2. Ctrl+Shift+T tira a última da lista, cria a aba na posição antiga e a recarrega pelo mesmo caminho da aba suspensa que acorda.
3. A lista é da janela e só fica na memória. Na janela privada, some quando ela fecha.

**Textos:** nenhum novo. O atalho vale com o foco na UI ou na página.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `shortcuts.ts` | `reopen-closed-tab` (Ctrl/Cmd+Shift+T) |
| `application` | `tab-manager.ts`, `ports.ts`, `browser-commands.ts` | lista de fechadas (25), `reopenClosed`, `TabView.historySnapshot` |
| `infrastructure` | `electron/tab-surface.ts` | `historySnapshot` lê `navigationHistory` sem fechar a página |

Nenhum canal IPC novo.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. Reabrir carrega a página de novo, como voltar a uma aba suspensa. |
| Grava em disco? Modo privado? | Não. A lista fica na memória da janela; a da janela privada some com ela. |
| Expõe algo novo via IPC? | Não. |
| Permissão sensível? | Não. Permissões "desta vez" não voltam com a aba. |
| Memória/CPU | Até 25 históricos por janela (só endereços e títulos). |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| atalho | atalhos | `src/main/domain/shortcuts.test.ts` |
| CA-01 a CA-06 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-03 | E2E | `tests/e2e/reopen-closed-tab.spec.ts` |

## 9. Tarefas

- [x] Lista de abas fechadas e reabrir
- [x] Atalho
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Quantas abas lembrar | 25 por janela |
| 2 | Formulários preenchidos voltam? | Não; volta o histórico, não o conteúdo da página |

## 11. Homologação

- [ ] Fechar uma aba com login (ex.: e-mail) e reabrir: volta logada, na mesma página

## Histórico

- 2026-11-21: criada e implementada.
