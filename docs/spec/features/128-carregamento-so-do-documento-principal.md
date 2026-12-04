# FEAT-128 — Carregamento da aba só pelo documento principal

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/128-carregamento-so-do-documento-principal` |
| **Requisitos** | RNF-PERF-01, RNF-PERF-02 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 15 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove (rotina diária de RAM e CPU) · 2026-12-01 |

## 1. Problema

O Chromium avisa `did-start-loading`, `did-navigate-in-page` e `did-stop-loading` também quando só um quadro da página troca o endereço sem recarregar (`history.replaceState`, `pushState` ou âncora), como faz um carrossel, um anúncio que gira ou um widget incorporado. O Glove tratava cada aviso como se fosse da aba: marcava "carregando", desmarcava, regravava a visita no histórico e na faxina de sites (duas escritas no SQLite), refazia o zoom, reagendava suspensão, salvamento da sessão e cofre, e mandava o estado inteiro para a interface, que redesenhava. Um quadro que gira 20 vezes por segundo fazia isso 60 vezes por segundo, com a aba parada.

## 2. Objetivo e fora de escopo

**Objetivo:** a aba só "carrega" quando o documento principal carrega, e só a navegação sem recarregar do documento principal atualiza o endereço e o histórico.

**Fora de escopo:**
- A carga normal de um quadro (`iframe` novo): também deixa de acender o "carregando" da aba, porque é o mesmo aviso do Chromium; o endereço da aba não muda.
- Coalescer mais o envio do estado para a interface: com o aviso certo, não há o que coalescer.

## 3. Histórias de usuário

- Como **quem deixa aberta uma página com carrossel ou anúncio que gira**, quero **que o navegador não trabalhe a cada volta do carrossel** para **gastar menos CPU e bateria**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página com um quadro que troca o endereço sem recarregar | O quadro troca 20 vezes | A aba não liga nem desliga o carregamento e não registra navegação | unitário |
| CA-02 | Uma aba | O documento principal carrega | O carregamento liga e desliga uma vez, e a navegação é registrada | unitário |
| CA-03 | Uma aba | O documento principal troca o endereço sem recarregar (`pushState`, âncora) | O endereço e o histórico da aba se atualizam | unitário |
| CA-04 | Um quadro carregando | O documento principal começa a navegar antes de o quadro terminar | A aba passa a carregar e o fim desliga o carregamento | unitário |
| CA-05 | O benchmark `frame-navigation` (quadro com `replaceState` 20/s) | 20 s parado | CPU do principal e da interface cai | medição |

## 5. Comportamento e interface

Nada visível muda, a não ser que o indicador de carregamento da aba deixa de piscar quando só um quadro trabalha.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `infrastructure` | `electron/page-events.ts` | `did-navigate-in-page` só com `isMainFrame`; `forwardMainFrameLoading` repassa o par de carregamento só quando `isLoadingMainFrame()` é verdadeiro no `did-start-loading` |

Conferido no Electron 45.5 (ordem dos avisos): no quadro, `did-start-loading` chega com `isLoadingMainFrame() === false`, depois `did-start-navigation` (`isMainFrame: false`), `did-navigate-in-page` (`isMainFrame: false`) e `did-stop-loading`. Na navegação do documento principal, `isLoadingMainFrame()` já é verdadeiro no `did-start-loading`. No `pushState` do documento principal ele é falso, mas o `did-navigate-in-page` (`isMainFrame: true`) atualiza o endereço e o histórico como antes.

Se o documento principal começar a navegar enquanto um quadro carrega (o Chromium não manda outro `did-start-loading`), o `did-start-navigation` do documento principal liga o carregamento, e o `did-stop-loading` seguinte volta a valer: a aba nunca fica presa em "carregando".

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Grava menos: as visitas repetidas do mesmo endereço, vindas de quadros, deixam de ir ao SQLite |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | `tests/benchmark/frame-navigation.spec.ts` (`GLOVE_MEASURE=frames`), quadro com `replaceState` 20 vezes por segundo, 20 s parado. Antes (3 rodadas): principal 910 / 950 / 900 ms, interface 550 / 560 / 540 ms. Depois (5 rodadas): principal 470 / 470 / 460 / 460 / 440 ms, interface 0 / 0 / 0 / 0 / 10 ms. Mediana: principal −49% (910 → 460 ms, 4,5% → 2,3% de um núcleo), interface −100% (550 → 0 ms). O que sobra no principal é do próprio Chromium (navegação do quadro). Sem custo de memória: uma variável por aba |
| Algum dado pode ir para log? Qual? | Não |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-04 | Página falsa com a ordem de avisos do Electron | `src/main/infrastructure/electron/page-events.test.ts` |
| CA-05 | Medição | `tests/benchmark/frame-navigation.spec.ts` |

## 9. Tarefas

- [x] `infrastructure`: `page-events.ts`
- [x] Testes dos critérios de aceite
- [x] Medição e `docs/benchmarks/README.md`

## 11. Homologação

- [ ] Indicador de carregamento da aba segue aparecendo ao abrir sites e ao recarregar (Windows)
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-01 | Criação, implementação e medição |
