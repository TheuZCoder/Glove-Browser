# FEAT-135 — Arquivar sozinho as abas paradas há dias

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/135-arquivar-abas-paradas` |
| **Requisitos** | RF-RES-23 (novo), RF-RES-20, RF-NAV-05 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 20 (etapa 2 do [FEAT-120](120-guardar-abas.md)) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-05 |

## 1. Problema

Quem usa "Restaurar abas" (FEAT-024) carrega para sempre abas que abriu uma vez e esqueceu. Cada uma ocupa a barra, entra na sessão e, ao ser tocada por engano, acorda um processo de página. O FEAT-120 guarda as abas na mão; falta fazer isso sozinho com as que ninguém abre há dias.

## 2. Objetivo e fora de escopo

**Objetivo:** nas configurações, em "Ao abrir", a opção "Guardar as abas paradas" (Nunca, padrão · 7 dias · 30 dias). Ligada, ao abrir o Glove, as abas restauradas que não foram para a frente nesse prazo vão para "Abas guardadas" num grupo, em vez de voltarem para a barra.

**Fora de escopo:**
- Arquivar com o Glove aberto. Isso pediria um relógio residente; ao abrir não custa nada (YAGNI). Quem nunca fecha o Glove tem o Ctrl+Shift+G.
- Aviso na barra de que abas foram guardadas (pode vir depois, se fizer falta na homologação).
- Dar nome aos grupos e reordenar (continua no FEAT-120 §2).

## 3. Histórias de usuário

- Como **quem acumula abas**, quero **que as que eu esqueci saiam da barra sozinhas, sem perder o endereço**, para **o Glove abrir leve e eu achar o que uso**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | "Restaurar abas" ligado e "Guardar as abas paradas" em 7 dias | o Glove abre com uma aba que não foi para a frente há 7 dias ou mais | ela vai para "Abas guardadas" e não volta para a barra | unitário · E2E |
| CA-02 | a mesma opção | entre as abas restauradas há a que estava na frente, uma fixada ou uma de arquivo antigo, sem data | essas voltam para a barra mesmo paradas | unitário |
| CA-03 | a opção em "Nunca" (padrão) | o Glove abre | todas as abas voltam, e o arquivo das abas guardadas nem abre | unitário · E2E |
| CA-04 | a opção ligada | gravar na lista falha | as abas voltam para a barra; nada se perde | unitário |
| CA-05 | a sessão guardada | a aba vai para a frente | a data dela muda no máximo uma vez por dia na sessão, e uma aba restaurada mantém a data que tinha | unitário |
| CA-06 | as configurações | o usuário escolhe o prazo | a escolha é gravada (preferências versão 27) e a opção só aparece habilitada com "Restaurar abas" ligado | unitário · E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. A sessão grava, por aba, o dia (contado desde 1970, UTC) em que ela saiu da frente: `usedOn`. A aba da frente grava o dia de hoje.
2. Ao abrir, com "Restaurar abas" ligado e o prazo escolhido, cada janela salva é dividida: as paradas (`hoje − usedOn ≥ prazo`) vão para um grupo novo em "Abas guardadas"; as outras voltam como antes.
3. A sessão seguinte já é gravada sem as guardadas.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Gravar na lista falha | as abas voltam para a barra, como se a opção estivesse desligada | o erro do SQLite, sem endereços (já registrado pelo repositório) |

**Acessibilidade:** grupo de rádio com setas, como a faxina dos sites (FEAT-108); desabilitado com "Restaurar abas" desligado.

**Textos:** `settings.startup.archiveIdle*` em `ui/i18n/pt-BR`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `idle-tabs.ts` | prazos aceitos (7, 30) e `null` |
| `domain` | `session/saved-session.ts`, `session/idle-tabs.ts`, `preferences.ts` | `usedOn` na sessão; `splitIdleTabs` decide o que fica; campo `archiveIdleTabsAfter` (v27) |
| `application` | `tab-states.ts`, `tab-manager.ts`, `settings-commands.ts` | a data da aba vai para a sessão e volta ao restaurar; comando da preferência |
| `composition` | `saved-tabs.ts`, `index.ts` | `archiveIdle` grava o grupo antes de abrir as janelas |
| `main/ipc` + `contracts` | `settings:set-archive-idle-tabs-after` | grava o prazo |
| `ui` | `ArchiveIdleTabs.tsx`, `PreferenceSections.tsx` | escolha do prazo em "Ao abrir" |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `settings:set-archive-idle-tabs-after` | `7 \| 30 \| null` (picklist) | `Result<void>` | entrada inválida |

### 6.3 Dados persistidos

- `session.json` ganha `usedOn` (inteiro) por aba; arquivo antigo sem o campo continua valendo (a aba fica).
- `preferences.json` versão 27, `archiveIdleTabsAfter` (padrão `null`).
- As abas guardadas vão para o `saved-tabs.sqlite` do FEAT-120. A janela privada não grava sessão, então não entra.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Um dia por aba na sessão, que já guarda o endereço; as abas paradas vão para a lista do FEAT-120. A privada não grava sessão. |
| Expõe algo novo à página web ou à UI via IPC? | Um canal de configuração com picklist; remetente validado pelo roteador. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero em repouso: nada residente nem periódico, só uma conta por aba ao abrir. O arquivo das abas guardadas só abre se houver aba parada. Com a data em dias, a sessão grava no máximo uma vez a mais por aba por dia. Cada aba guardada é uma aba a menos na barra. Benchmark antes e depois no PR. |
| Algum dado pode ir para log? Qual? | Não há log novo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | o que fica e o que vai, aba da frente recalculada | `src/main/domain/session/idle-tabs.test.ts` |
| CA-05 | `usedOn` gravado e lido; data mantida ao restaurar | `src/main/domain/session/saved-session.test.ts`, `src/main/application/tab-manager.session.test.ts` |
| CA-06 | preferência v27 e comando | `src/main/domain/preferences.test.ts`, `src/main/application/settings-commands.test.ts` |
| CA-01, CA-03, CA-04 | `archiveIdle` com lista falhando e opção desligada | `src/main/composition/saved-tabs.test.ts` |
| CA-01, CA-06 | sessão com aba de 10 dias atrás vai para a lista ao abrir | `tests/e2e/archive-idle-tabs.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `usedOn`, `splitIdleTabs`, preferência v27
- [x] `application` + `composition`: data na sessão, `archiveIdle` ao abrir
- [x] `ui`: prazo em "Ao abrir"
- [x] Testes dos critérios de aceite
- [x] Documentação (requisitos, TODO)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quando conferir as abas paradas? | relógio com o Glove aberto · só ao abrir | Só ao abrir: nada residente (prioridade de leveza). |
| 2 | Resolução da data | milissegundos · dias | Dias: a sessão não regrava a cada troca de aba. |
| 3 | Prazos | 3/7/14/30 · 7/30 | 7 e 30, com Nunca como padrão: poucas escolhas, como a faxina. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-05 | Criação e implementação (rotina noturna de novas funções) |
