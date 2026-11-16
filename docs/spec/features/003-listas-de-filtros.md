# FEAT-003 — Listas de filtros embutidas e atualização periódica

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/003-listas-de-filtros` |
| **Requisitos** | RF-ADB-05, RF-ADB-06, RF-PRV-01 |
| **Pilar principal** | Bloqueador |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0003, ADR-0005 |
| **Autor / data** | Glove · 2026-11-16 |

## 1. Problema

Hoje o Glove baixa as listas de filtros na primeira execução e nunca mais. Sem rede na primeira vez, não há proteção; depois, as listas envelhecem para sempre. Além disso, se o download travar, a primeira navegação espera indefinidamente.

## 2. Objetivo e fora de escopo

**Objetivo:** proteger desde o primeiro uso, mesmo sem rede, manter as listas atualizadas e deixar o usuário desligar essa atualização (D-05, opção B).

**Fora de escopo:**
- Intervalo configurável pelo usuário e botão "atualizar agora" (entram com a página de configurações, FEAT-008). O intervalo fica fixo em 24 h.
- Listas e regras personalizadas (RF-ADB-07).
- Atualização diferencial: a cada atualização as listas são baixadas inteiras.

## 3. Histórias de usuário

- Como **usuário**, quero **estar protegido assim que instalo**, mesmo sem internet.
- Como **usuário**, quero **listas recentes** sem ter de pensar nisso.
- Como **usuário preocupado com privacidade**, quero **desligar qualquer requisição automática** do navegador.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | instalação nova, sem rede, com listas embutidas | o Glove abre | a proteção fica ativa com as listas embutidas | unitário |
| CA-02 | listas com mais de 24 h e atualização ligada | o Glove abre ou passa 1 h | as listas são baixadas, salvas e passam a valer sem reiniciar | unitário |
| CA-03 | a atualização falha | — | as listas atuais continuam valendo e o painel informa a falha | unitário |
| CA-04 | a atualização desligada | o Glove abre | nenhuma requisição de listas é feita | unitário |
| CA-05 | o cache salvo é de outra versão do motor ou está corrompido | o Glove abre | usa as listas embutidas (ou baixa, se permitido) | unitário |
| CA-06 | o motor demora mais de 8 s para carregar | o usuário navega | a navegação segue e o botão continua em "Iniciando", nunca "Protegido" | unitário |
| CA-07 | o painel aberto | — | mostra a data das listas e o interruptor "Atualizar listas automaticamente" | E2E |

## 5. Comportamento e interface

**Ordem de carga do motor** (a primeira que funcionar):
1. Cache em `userData` (última atualização baixada).
2. Listas embutidas no instalador (`resources/filters`).
3. Download, somente se a atualização automática estiver ligada.

**Atualização:** ao terminar a carga e depois a cada hora, o Glove verifica se as listas têm mais de 24 h. Se tiverem e a atualização estiver ligada, baixa as listas, monta um motor novo, grava o cache de forma atômica e troca o motor na sessão. As exceções por site e os contadores não mudam.

**Painel de proteção:** linha "Listas de 16/11/2026" (ou "Não foi possível atualizar. Em uso: listas de 16/11/2026") e o interruptor "Atualizar listas automaticamente".

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Atualização falha | Aviso no painel; proteção continua | Erro, sem URL de página |
| Nenhuma lista disponível e atualização desligada | "Indisponível" | Erro |

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `blocker/filter-updates.ts`, `preferences.ts` (v3) | Quando uma atualização é devida; `filterUpdatesEnabled` |
| `application` | `BlockerService`, `set-filter-updates.ts` | Estado das listas, atualização sem concorrência, limite de espera da navegação |
| `infrastructure` | `blocker/engine-source.ts`, `blocker/ghostery-blocker.ts` | Ordem cache → embutida → download; troca do motor na sessão |
| `contracts` | `channels.ts`, `schemas.ts`, `browser-state.ts` | Canal `blocker:set-filter-updates`; `BlockerState.filters` |
| `ui` | `protection-panel/*` | Data das listas e interruptor |
| build | `scripts/build-filter-engines.mjs`, `package.json` | Gera `resources/filters/*.bin` e empacota em `extraResources` |

**Listas embutidas não ficam no Git.** São ~13 MB de binário que muda todo dia. O script `npm run filters:build` as gera, e `npm run dist:win` o executa antes de empacotar. Em desenvolvimento, sem os arquivos, o Glove cai no passo 3 (download), como antes.

### 6.2 Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `blocker:set-filter-updates` | `boolean` | `void` |

### 6.3 Dados persistidos

- `preferences.json` versão 3: novo campo `filterUpdatesEnabled` (padrão `true`). Versões 0 a 2 migram sem perda.
- `adblock-engine.bin` e `tracker-engine.bin` em `userData`: já existiam; agora são regravados a cada atualização. A data das listas é a data de modificação do arquivo.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Sim, a que já existia (ADR-0005): GET das listas em `raw.githubusercontent.com`, sem identificador. Passa de "uma vez" para "no máximo uma vez a cada 24 h" e pode ser desligada |
| Grava algo em disco? | Os dois motores serializados e a preferência |
| Impacto | Instalador ~13 MB maior. Atualização monta o motor novo em segundo plano (pico de ~100 MB por alguns segundos) |
| Dados em log? | Nenhuma URL de página |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-01, CA-04, CA-05 | `src/main/infrastructure/blocker/engine-source.test.ts` |
| CA-02, CA-03, CA-06 | `src/main/application/blocker-service.test.ts`, `src/main/domain/blocker/filter-updates.test.ts` |
| Preferências v3 | `src/main/domain/preferences.test.ts` |
| CA-07 | `tests/e2e/filter-lists.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: regra de atualização devida, preferências v3
- [x] `application`: estado das listas, atualização, limite de espera
- [x] `infrastructure`: ordem de carga e troca do motor
- [x] Script de build e empacotamento
- [x] `ui`: data e interruptor
- [x] E2E

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | D-05: origem das listas | A: só download · B: embutida + atualização desativável · C: só embutida | B (recomendação aceita) |
| 2 | Listas embutidas no Git? | A: sim · B: geradas no build | B: evita 13 MB de binário novo a cada atualização no histórico |
| 3 | Sem listas e com atualização desligada | A: baixar mesmo assim · B: ficar "Indisponível" | B: desligar tem de significar zero requisições |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Instalador Windows abre protegido sem rede (CA-01 no pacote real)
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-16 | Criação e implementação |
