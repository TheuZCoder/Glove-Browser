# FEAT-001 — Contador de bloqueios por aba

> **Este é o exemplo de referência do template.** Ele descreve uma feature real do plano (RF-ADB-03), mas o status é `Proposto`: ainda depende das decisões da Fase 1.

| Campo | Valor |
|---|---|
| **Status** | Proposto |
| **Branch** | `feature/001-contador-de-bloqueios` |
| **Requisitos** | RF-ADB-03, RF-ADB-06, RNF-PERF-02 |
| **Pilar principal** | Bloqueador |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | ADR-0003, ADR-0004, ADR-0008 |
| **Autor / data** | Glove · 2026-11-16 |

## 1. Problema

O usuário não sabe se o bloqueador está fazendo algo em uma página. Hoje o painel só diz "Protegido", sem números.

## 2. Objetivo e fora de escopo

**Objetivo:** mostrar, no botão de proteção, quantas requisições foram bloqueadas na aba atual, e no painel separar anúncios de rastreadores.

**Fora de escopo:**
- Histórico de bloqueios entre sessões ou estatísticas acumuladas por dia.
- Lista detalhada das URLs bloqueadas (pode virar outra feature).
- Contagem de elementos ocultados por filtros cosméticos.

## 3. Histórias de usuário

- Como **usuário comum**, quero **ver um número no ícone de proteção** para **saber que o bloqueador está funcionando**.
- Como **usuário curioso**, quero **ver quantos itens eram anúncios e quantos eram rastreadores** para **entender o que a página tentava fazer**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma aba aberta numa página de teste com 3 anúncios e 2 rastreadores conhecidos | a página termina de carregar | o botão mostra `5` | E2E |
| CA-02 | a aba com contador `5` | o usuário navega para outra página (navegação de documento principal) | o contador volta para `0` e passa a contar a nova página | integração |
| CA-03 | a aba com contador `5` | ocorre navegação dentro da página (`#âncora`, `pushState`) | o contador permanece `5` | unitário |
| CA-04 | duas abas, A com 5 bloqueios e B com 2 | o usuário alterna de A para B | o botão mostra `2` | integração |
| CA-05 | o bloqueador desligado ou indisponível | qualquer navegação | o botão não mostra número e o estado continua "Desativado"/"Indisponível" | unitário |
| CA-06 | o painel de proteção aberto | há bloqueios na aba | o painel mostra "Anúncios: N" e "Rastreadores: M", com N + M igual ao número do botão | E2E |
| CA-07 | uma página que gera 500 bloqueios por segundo | ela carrega | a UI recebe no máximo 4 atualizações de contador por segundo | integração |

## 5. Comportamento e interface

**Fluxo principal**
1. O motor Ghostery emite `request-blocked` com a requisição e o filtro que casou.
2. O adaptador identifica a aba pelo `webContentsId` e a categoria pelo filtro (lista de origem: EasyList → anúncio; EasyPrivacy → rastreador; outras → anúncio).
3. O caso de uso incrementa o contador da aba no estado do principal.
4. O estado é enviado à UI com *debounce* de 250 ms.
5. A UI mostra o número no botão; acima de 999 mostra `999+`.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Evento de bloqueio sem aba correspondente (ex.: service worker) | Nada; conta só no total da sessão | Nada (caso esperado) |
| Filtro sem lista de origem identificável | Conta como "anúncio" | Contagem agregada de filtros sem categoria, sem URL |

**Acessibilidade:** o botão anuncia "Proteção ativa, 5 itens bloqueados nesta página" (`aria-label`). O número não depende só de cor.

**Textos:** `protection.blockedCount`, `protection.ads`, `protection.trackers`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `blocker/block-counter.ts` | Estrutura imutável do contador; regras de zerar em navegação principal e categorizar |
| `application` | `blocker/record-blocked-request.ts` | Recebe evento de bloqueio, atualiza o contador da aba |
| `infrastructure` | `blocker/ghostery-adapter.ts` | Escuta `request-blocked`, traduz para evento de domínio |
| `main/ipc` + `contracts` | `contracts/browser-state.ts` | Adiciona `blockedCount: { ads, trackers }` em `TabState` |
| `ui` | `features/protection-panel/*` | Mostra número e detalhamento |

### 6.2 Contratos IPC

Sem canal novo. O evento existente `browser:state` passa a incluir, em cada aba:

| Campo | Tipo | Validação |
|---|---|---|
| `blockedCount.ads` | inteiro ≥ 0 | esquema em `contracts` |
| `blockedCount.trackers` | inteiro ≥ 0 | esquema em `contracts` |

### 6.3 Dados persistidos

Nenhum. O contador vive em memória e some ao fechar a aba.

### 6.4 Dependências novas

Nenhuma.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Não |
| Grava algo em disco? Modo privado? | Não grava; comportamento idêntico no modo privado |
| Expõe algo novo à página ou à UI? | Só dois inteiros por aba no estado já existente; nada para páginas web |
| Pede permissão sensível? | Não |
| Impacto de memória/CPU | Desprezível; o risco é re-render excessivo, mitigado pelo *debounce* (CA-07) |
| Dados em log? | Nenhuma URL; só contagem agregada de filtros sem categoria |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-03, CA-05 | Regras do contador | `src/main/domain/blocker/block-counter.test.ts` |
| CA-02, CA-04, CA-07 | Caso de uso + estado publicado | `tests/integration/blocker/block-counter.test.ts` |
| CA-01, CA-06 | Página de teste local com anúncios e rastreadores falsos | `tests/e2e/blocker-counter.spec.ts` |

## 9. Tarefas

- [ ] Spec aprovada
- [ ] `domain`: `BlockCounter` com testes (CA-03, CA-05)
- [ ] `infrastructure`: tradução do evento `request-blocked` com categoria
- [ ] `application`: `RecordBlockedRequest` e zerar em navegação principal
- [ ] `contracts`: `blockedCount` em `TabState`
- [ ] `ui`: número no botão e detalhamento no painel, com textos em i18n
- [ ] Página de teste local e E2E (CA-01, CA-06)
- [ ] Atualizar RF-ADB-03 no `TODO.md`

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Mostrar o número quando é `0`? | A: esconder · B: mostrar `0` | Proposta: A |
| 2 | Categorizar por lista de origem é suficiente? | A: sim · B: usar a base de rastreadores da Ghostery (`trackerdb`) | Proposta: A agora, B em outra feature |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-16 | Criação como exemplo de referência |
