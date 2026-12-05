# FEAT-001 — Contador de bloqueios por aba

> Também serve de exemplo preenchido do template.

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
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
| CA-07 | uma página que gera 500 bloqueios por segundo | ela carrega | a UI recebe no máximo 4 atualizações de contador por segundo | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O motor Ghostery emite `request-blocked` (requisição cancelada) ou `request-redirected` (script trocado por versão inofensiva via `$redirect`). Os dois contam como bloqueio.
2. O adaptador identifica o conteúdo pelo `tabId` do Ghostery (que é o `webContentsId`) e classifica a requisição: se um segundo motor, só com regras de rede de EasyPrivacy + uBO privacy, casa com ela, é **rastreador**; senão, **anúncio**. (O motor principal não guarda de qual lista veio cada regra; ver ADR-0003.)
3. O caso de uso `recordBlockedRequest` soma no total da sessão e na aba dona do conteúdo.
4. O estado é enviado à UI em segundo plano: no máximo a cada 1 s (`StatePublisher`, urgência `background`; era 250 ms até a [FEAT-131](131-contadores-uma-vez-por-segundo.md)). Ações do usuário continuam com ~16 ms.
5. A UI mostra o número no botão; acima de 999 mostra `999+`. Zero não aparece.
6. O contador zera quando o documento principal da aba começa a navegar para outro documento (`did-start-navigation`, `isSameDocument: false`) e quando o usuário navega pela barra.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Evento de bloqueio sem aba correspondente (ex.: service worker) | Nada; conta só no total da sessão | Nada (caso esperado) |
| Classificador de rastreadores não carregou | Tudo conta como "anúncio"; o total continua certo | Um aviso na inicialização, sem URL |

**Acessibilidade:** o botão anuncia "Proteção ativa, 5 itens bloqueados nesta página" (`aria-label`). O número não depende só de cor.

**Textos:** `protection.blockedCount`, `protection.ads`, `protection.trackers`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `blocker/block-counter.ts` | Contador imutável; regra de zerar em navegação de documento |
| `application` | `record-blocked-request.ts`, `TabManager.recordBlocked`, `BlockerService.recordBlocked`, `StatePublisher` (urgência) | Soma na aba e na sessão; limita envios a 1/s (FEAT-131) |
| `infrastructure` | `blocker/ghostery-blocker.ts`, `electron/tab-surface.ts` | Escuta `request-blocked`/`request-redirected` e classifica; `did-start-navigation` → zera |
| `contracts` | `block-count.ts`, `browser-state.ts` | `TabState.blocked` e `BlockerState.sessionBlocked`, ambos `{ ads, trackers }` |
| `ui` | `features/protection-panel/*` | Número no botão, detalhamento e total da sessão no painel |

### 6.2 Contratos IPC

Sem canal novo. O evento existente `browser:state` passa a incluir, em cada aba:

| Campo | Tipo | Validação |
|---|---|---|
| `blocked.ads` / `blocked.trackers` (em cada aba) | inteiro ≥ 0 | tipo em `contracts` (saída do principal; ver ADR-0008) |
| `blocker.sessionBlocked.ads` / `.trackers` | inteiro ≥ 0 | idem |

### 6.3 Dados persistidos

Nenhum. O contador vive em memória e some ao fechar a aba.

### 6.4 Dependências novas

Nenhuma. O classificador usa o próprio Ghostery. Custo: ~6 MB de memória e um download a mais na primeira execução (mesmo destino das listas, ver ADR-0005).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede por conta própria? | Sim, uma vez: baixa EasyPrivacy + uBO privacy para o classificador e guarda em cache (`tracker-engine.bin`). Registrado no ADR-0005; FEAT-003 torna desativável |
| Grava algo em disco? Modo privado? | Não grava; comportamento idêntico no modo privado |
| Expõe algo novo à página ou à UI? | Só dois inteiros por aba no estado já existente; nada para páginas web |
| Pede permissão sensível? | Não |
| Impacto de memória/CPU | ~6 MB do classificador; CPU só por requisição bloqueada; re-render limitado a 1/s (CA-07, FEAT-131) |
| Dados em log? | Nenhuma URL; só contagem agregada de filtros sem categoria |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02, CA-03 | Regras do contador | `src/main/domain/blocker/block-counter.test.ts` |
| CA-02, CA-03, CA-04 | Contador por aba e reset | `src/main/application/tab-manager.test.ts` |
| CA-05 | Número só com proteção ativa | `src/ui/features/protection-panel/protection-status.test.ts` |
| CA-07 | Rajada → ≤ 1 envio/s (era ≤ 4 até a FEAT-131) | `src/main/application/state-publisher.test.ts` |
| CA-01, CA-02, CA-06 | Página local que pede 3 scripts de anúncio e 2 de rastreio; navegação para página limpa | `tests/e2e/blocker-counter.spec.ts` |

## 9. Tarefas

- [x] Spec aprovada
- [x] `domain`: `BlockCounter` com testes (CA-03, CA-05)
- [x] `infrastructure`: tradução do evento `request-blocked` com categoria
- [x] `application`: `RecordBlockedRequest` e zerar em navegação principal
- [x] `contracts`: `blockedCount` em `TabState`
- [x] `ui`: número no botão e detalhamento no painel, com textos em i18n
- [x] Página de teste local e E2E (CA-01, CA-06)
- [x] Atualizar RF-ADB-03 no `TODO.md`

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Mostrar o número quando é `0`? | A: esconder · B: mostrar `0` | A |
| 2 | Categorizar por lista de origem é suficiente? | A: sim · B: usar a base de rastreadores da Ghostery (`trackerdb`) | A, com ajuste: o motor não guarda a lista de origem, então um segundo motor só com listas de privacidade decide. `trackerdb` fica para outra feature |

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
| 2026-11-16 | Implementada; classificação por segundo motor, `$redirect` conta como bloqueio, total da sessão no painel |
| 2026-12-04 | Envio em segundo plano a cada 1 s, não 250 ms (FEAT-131) |
