# FEAT-051 — O que o Glove enviou

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/051-conexoes-do-glove` |
| **Requisitos** | RF-PRV-15 (novo), RF-PRV-01 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 1 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0005 |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

O Glove promete zero telemetria (RF-PRV-01), mas o usuário só consegue conferir isso com um analisador de rede. Nenhum navegador mostra o tráfego do próprio navegador.

## 2. Objetivo e fora de escopo

**Objetivo:** uma página interna lista, ao vivo, cada pedido que o próprio Glove fez à rede nesta execução, com o motivo (a linha do ADR-0005) e o resultado. Pedido fora do ADR-0005 aparece em destaque.

**Fora de escopo:**
- Os pedidos das páginas: são do usuário, e o bloqueador já conta o que corta (FEAT-001).
- Cada consulta do DNS sobre HTTPS: o Chromium resolve por dentro e não avisa. A página diz qual servidor está em uso.
- Guardar a lista em disco ou exportar.

## 3. Histórias de usuário

- Como **usuário preocupado com privacidade**, quero **ver o que o navegador enviou e para onde** para **confiar no "zero telemetria" sem ferramentas técnicas**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O navegador baixou listas de filtros | O usuário abre Configurações → Sobre → "O que o Glove enviou" | A linha mostra hora, "Listas de filtros", destino e resultado | unitário |
| CA-02 | Um pedido do processo principal fora da tabela do ADR-0005 | A página está aberta | A linha aparece como "Fora da lista permitida", em destaque, com um alerta | unitário · E2E |
| CA-03 | O pedido tinha consulta (`?token=...`) | Ele aparece na lista | O destino mostra só origem e caminho | unitário · E2E |
| CA-04 | Mais de 200 pedidos | Um novo chega | O mais antigo sai; nada vai para o disco | unitário |
| CA-05 | Uma janela Tor abre e fecha | A página está aberta | Aparecem "Rede Tor · Conectou" e "Desconectou" | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Na partida, o Glove envolve o `fetch` do processo principal (listas de filtros e listas do usuário) e, com o app pronto, observa a sessão do `electron-updater` e a da interface com `onCompleted`/`onErrorOccurred`, que só leem.
2. Cada pedido vira uma entrada num buffer de 200 em memória, com o motivo calculado pela tabela do ADR-0005.
3. A página lê a lista a cada 2 s, só enquanto está aberta. Abaixo, mostra o que pode falar com a rede sem aparecer pedido a pedido: o DNS em uso e os interruptores de listas e de atualização.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Pedido falhou | "Falhou" na linha | Nada além do que o módulo dono já registra |

**Acessibilidade:** tabela com cabeçalhos; o alerta de pedido inesperado usa `role="alert"`; Esc fecha.

**Textos:** `pt-BR/insights.ts` (`connections`), `settings.about.connections*`.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `connections/connection-purpose.ts`, `connections/connection-log.ts` | Motivo pela tabela do ADR-0005; buffer circular |
| `application` | `connection-monitor.ts` | Junta pedidos, listas do usuário e o tor |
| `infrastructure` | `electron/connection-monitor.ts` | Envolve o `fetch` e observa sessões |
| `composition` | `connections.ts`, `blocking.ts` (saiu de `index.ts`), `index.ts` | Monta tudo; endurece a sessão do `electron-updater` |
| `contracts` + `ipc` | `connections.ts`, canal `connections:list` | Só leitura, sem entrada |
| `ui` | `features/connections/ConnectionsPage.tsx`, `shared/use-polled-read.ts`, `styles/connections.css` | A página |

| Canal | Entrada | Saída |
|---|---|---|
| `connections:list` | nenhuma | `ConnectionsState` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Só observa. |
| Grava algo em disco? Como se comporta no modo privado? | Não. As janelas privadas veem a mesma lista: ela não tem nada das páginas. |
| Expõe algo novo à página web ou à UI via IPC? | Um canal só de leitura, sem entrada, para a UI. As páginas não o alcançam. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | No máximo 200 entradas pequenas. O envoltório do `fetch` e os observadores só rodam quando o navegador faz um pedido, o que é raro. A página lê a cada 2 s só aberta. |
| Algum dado pode ir para log? Qual? | Nada novo. |

Achado no desenvolvimento: abrir a sessão do `electron-updater` sem endurecê-la fazia o Chromium baixar o dicionário do corretor (o teste do FEAT-039 pegou). Ela agora recebe o `hardenSession` como as outras.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-03 | Motivo e destino | `src/main/domain/connections/connection-purpose.test.ts` |
| CA-04 | Buffer | `src/main/domain/connections/connection-log.test.ts` |
| CA-01, CA-05 | Monitor | `src/main/application/connection-monitor.test.ts` |
| CA-02 | `fetch` observado e intacto | `src/main/infrastructure/electron/connection-monitor.test.ts` |
| CA-02, CA-03 | `fetch` no principal aparece em destaque e sem consulta | `tests/e2e/connections.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `composition`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-15, ADR-0005 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Envolver o `fetch` global ou cada chamada | Global · Cada chamada | Global: é o único jeito de aparecer um pedido que ninguém previu |
| 2 | Guardar em disco | Sim · Não | Não: seria um histórico novo para proteger |

## 11. Homologação

- [ ] Verificado em build de produção (listas e atualização aparecem)
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
