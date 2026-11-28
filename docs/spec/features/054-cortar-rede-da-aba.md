# FEAT-054 — Cortar a rede da aba

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/054-cortar-rede-da-aba` |
| **Requisitos** | RF-PRV-16 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 4 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0005 (o que o Glove envia) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Uma página aberta continua falando com a rede enquanto o usuário só lê: analytics, eventos de rolagem, anúncios que trocam sozinhos. Cortar isso hoje só existe escondido no modo "offline" das ferramentas de desenvolvedor.

## 2. Objetivo e fora de escopo

**Objetivo:** um interruptor "Cortar a rede desta aba" no painel de proteção e o atalho Ctrl+Shift+X. A página fica aberta e usável, mas nenhum pedido novo sai dela. A barra mostra "Rede cortada"; um clique devolve a rede. Navegar pelo Glove (barra de endereço, recarregar, voltar, avançar) também devolve.

**Fora de escopo:**
- Conexões que já estavam abertas antes do corte (um WebSocket aberto continua até a página fechá-lo) e WebRTC, que não passa pelo `webRequest`.
- Pedidos de service workers, que não pertencem a uma aba.
- Manter o corte depois que a aba é suspensa: a página fecha, e acordar é uma navegação pedida pelo usuário.

## 3. Histórias de usuário

- Como **quem lê um artigo ou usa uma calculadora**, quero **cortar a rede da aba** para **a página não mandar nada sobre mim enquanto eu leio**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Aba com página | O usuário liga "Cortar a rede desta aba" ou aperta Ctrl+Shift+X | Os pedidos da página falham, a página continua aberta e a barra mostra "Rede cortada" | unitário · E2E |
| CA-02 | Rede cortada | A página tenta ir para outro endereço ou abrir pop-up | A navegação é cancelada e o pop-up conta como bloqueado | unitário |
| CA-03 | Rede cortada | O usuário clica "Rede cortada", recarrega, volta, avança ou navega | A rede volta | unitário · E2E |
| CA-04 | Nenhuma aba cortada e bloqueador desligado | Qualquer pedido | Nenhum código do Glove roda no pedido | unitário |
| CA-05 | Nova guia ou página de erro | O usuário tenta cortar | Nada acontece | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O `RequestGate` passa a ser o dono único do `webRequest.onBeforeRequest` de cada sessão. O Electron aceita um ouvinte só; o bloqueador (Ghostery) agora se registra nele.
2. Cortar a aba põe o id do `webContents` na lista do gate. Todo pedido com esse `webContentsId` é cancelado antes do bloqueador e não conta como anúncio ou rastreador.
3. A página não navega sozinha: o `will-navigate` e o `will-redirect` são cancelados e os pop-ups vão para a lista de bloqueados.
4. Navegar pelo Glove tira o corte antes de carregar. Fechar a página (ou suspender) tira o id do gate.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Página tenta buscar algo | O pedido falha dentro da página, como sem internet | Nada |

**Acessibilidade:** o interruptor é um `switch` "Cortar a rede desta aba"; o aviso é um botão "A rede desta aba está cortada. Devolver a rede".

**Textos:** `pt-BR/insights.ts` (`networkCut`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `page-status.ts` (`networkCut`), canal `tabs:toggle-network-cut` | Estado e pedido da UI |
| `domain` | `shortcuts.ts` (`toggle-network-cut`) | Ctrl+Shift+X |
| `application` | `ports.ts` (`TabView.setNetworkCut`), `tab-record.ts`, `tab-page.ts`, `tab-events.ts`, `tab-loader.ts`, `tab-manager.ts`, `browser-commands.ts` | Cortar, devolver ao navegar, barrar navegação e pop-up da página |
| `infrastructure` | `electron/request-gate.ts`, `electron/tab-surface.ts`, `blocker/ghostery-blocker.ts` | Cancelar os pedidos do conteúdo cortado |
| `ui` | `toolbar/PageStatusChips.tsx`, `protection-panel/ProtectionPanel.tsx`, `app/BrowserChrome.tsx` | Interruptor e aviso |

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:toggle-network-cut` | nenhuma | corta ou devolve a rede da aba ativa |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Ela impede requisições. |
| Grava algo em disco? Como se comporta no modo privado? | Não. O corte vive só na memória, com a página; funciona igual na janela privada e na Tor. |
| Expõe algo novo à página web ou à UI via IPC? | Um canal sem entrada para a UI. A página não sabe do corte, só vê os pedidos falharem. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Uma consulta num `Set` por pedido. Sem aba cortada e com o bloqueador desligado, o ouvinte nem existe. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-03, CA-05 | `TabManager` com view falsa | `src/main/application/tab-manager.network-cut.test.ts` |
| CA-01, CA-04 | Gate com sessão falsa | `src/main/infrastructure/electron/request-gate.test.ts` |
| CA-01 | Atalho | `src/main/domain/shortcuts.test.ts`, `src/main/application/browser-commands.test.ts` |
| CA-01, CA-03 | Página que pede à rede a cada 200 ms | `tests/e2e/network-cut.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-16 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como cortar | Modo offline do DevTools (CDP) · `webRequest` | `webRequest`: já está no caminho de todo pedido e não ocupa o depurador da página, que o orçamento de CPU usa |
| 2 | Atalho | Ctrl+Shift+X · nenhum | Ctrl+Shift+X: nenhum outro navegador usa |
| 3 | O corte sobrevive à navegação | Sim · Não | Não: navegar pelo Glove é pedir rede |

## 11. Homologação

- [ ] Verificado em build de produção com um site de notícias real
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
