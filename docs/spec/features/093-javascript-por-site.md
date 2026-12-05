# FEAT-093 — JavaScript por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/093-javascript-por-site` |
| **Requisitos** | RF-PRV-25 (novo) |
| **Pilar principal** | Recursos e privacidade |
| **Fase do TODO** | Fase 17 (item 10 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0005 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Muitos sites de texto (notícias, blogs, receitas) funcionam sem JavaScript, e é o JavaScript que gasta CPU e memória e que rastreia. Não havia como desligá-lo.

## 2. Objetivo e fora de escopo

**Objetivo:** no painel de proteção, "JavaScript neste site". Desligado, a página do site (e os quadros dentro dela) não roda script nenhum: os pedidos de script não saem, e o HTML chega com `Content-Security-Policy: script-src 'none'`, que pega o script embutido. A barra mostra o aviso "JS desligado", que liga de novo. A lista fica nas configurações (Privacidade).

**Fora de escopo:**
- Mudar a lista pela janela privada: o interruptor não aparece lá, para não gravar no disco o site visitado. A lista salva vale nas privadas.
- Desligar por padrão e liberar por site.

## 4. Critérios de aceite

- **CA-01** — Desligar no painel recarrega a página sem rodar o script embutido nem o de fora.
- **CA-02** — Vale em todo o site (`www.` e subdomínios) e nas próximas páginas.
- **CA-03** — O aviso "JS desligado" liga de novo e recarrega; a página volta a rodar script.
- **CA-04** — A CSP do próprio site continua; a do Glove só soma.
- **CA-05** — Lista vazia e bloqueador desligado: nenhum ouvinte de resposta na sessão.

## 6. Design técnico

- `RequestGate` passa a ser dono também do `onHeadersReceived` (o Electron aceita um só): o bloqueador entra por `setHeadersHandler`, e `setScriptsOff` cancela `script` e soma a CSP em `mainFrame`/`subFrame`, inclusive na resposta que o bloqueador devolve.
- `domain/scripts-off`: de que página é o pedido (o documento principal é a página nova) e a lista alternada.
- `composition/scripts-off.ts`: lista em `Preferences.scriptsOffSites` (versão 21), IPC `blocker:toggle-scripts` e `settings:remove-scripts-off-site`. Ligada pelos mesmos pontos do modo cofre (`vault.ts`), sem linhas novas no `index.ts`.
- `PageStatus.scriptsOff` → aviso na barra e interruptor no painel.

## 7. Privacidade, segurança e recursos

- **Rede:** menos pedidos nos sites desligados; nada novo nos outros.
- **Dados:** a lista é gravada só a partir da janela normal.
- **Memória/CPU:** negativo nos sites desligados; nos outros, com lista não vazia, uma consulta por pedido.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Página do pedido, lista | `domain/scripts-off/scripts-off.test.ts` |
| Unitário | CA-04, CA-05, cancelamento e CSP com e sem bloqueador | `infrastructure/electron/request-gate.scripts.test.ts` |
| Unitário | Preferência e migração da versão 20 | `domain/preferences.test.ts` |
| E2E | CA-01 a CA-03 | `tests/e2e/scripts-off.spec.ts` |

## 11. Homologação

- [ ] No Windows, desligar o JavaScript num site de notícias e conferir que o texto aparece e a CPU da aba cai no gerenciador de tarefas
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
