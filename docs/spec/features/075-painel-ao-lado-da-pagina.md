# FEAT-075 — Painéis da barra ao lado da página, sem congelar o vídeo

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/066-painel-ao-lado-da-pagina` (aberta antes da renumeração) |
| **Requisitos** | RF-NAV-13 (novo), RNF-PERF-02 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 12 |
| **ADRs relacionados** | ADR-0019 (substitui a regra do BUG-001 para os painéis da barra) |
| **Autor / data** | Claude, a pedido do Matheus · 2026-11-27 |

## 1. Problema

Desde o BUG-001, abrir um painel da barra (Proteção, Downloads, Pop-ups bloqueados) tira a página da janela e põe uma foto dela no lugar. Um vídeo parece congelado enquanto o painel está aberto e volta ao fechar. O Matheus pediu algo "mais smooth, deixando o vídeo por trás rodando e não congelado".

## 2. Objetivo e fora de escopo

**Objetivo:** com um painel da barra aberto, a página continua na janela e viva (vídeo tocando, animações, rolagem, cliques). Ela encolhe pela largura de uma faixa à direita, e o painel fica nessa faixa, sem cobri-la.

**Fora de escopo:**
- O que precisa cobrir a página continua como no BUG-001 (foto no lugar): diálogo de permissão, diálogo de protocolo externo, lista de sugestões da barra de endereço e as páginas internas (configurações, histórico, favoritos, tarefas, conexões, rastreadores, licenças). As páginas internas cobrem a área toda de propósito; os diálogos e as sugestões ficam para uma próxima etapa (seção 10).
- Animação de abrir e fechar a faixa (RNF-PERF-02: sem efeitos caros).

## 3. Histórias de usuário

- Como **usuário assistindo a um vídeo**, quero **abrir o painel de proteção** para **ver os bloqueios sem o vídeo parar ou virar foto**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página aberta | Abro Proteção, Downloads ou Pop-ups | A página continua na janela, encolhida pela largura da faixa (336 px), sem foto | unitário · E2E |
| CA-02 | Um painel da barra aberto | A página está animando (vídeo, `requestAnimationFrame`) | Ela continua desenhando quadros | E2E |
| CA-03 | Um painel da barra aberto | Fecho o painel (X, Esc ou o botão) | A página volta à largura toda | E2E |
| CA-04 | Uma página aberta | Abro algo que cobre a página (histórico, permissão, sugestões) | Como no BUG-001: a página sai da janela e a foto fica no lugar | unitário · E2E |
| CA-05 | Painel da barra aberto | Algo que cobre a página abre junto | A página sai da janela; ao fechar o que cobre, ela volta ainda encolhida ao lado do painel | unitário |
| CA-06 | Painel da barra aberto e várias abas | Troco de aba | A aba nova aparece já encolhida; as abas de fundo não refazem o layout à toa | manual |

## 5. Comportamento e interface

**Fluxo principal**
1. O usuário clica em "Protegido" (ou Downloads, ou Pop-ups).
2. A UI avisa o principal `{ cover: false, beside: true }`. O principal encolhe só a view na janela; a página refaz o layout uma vez e segue rodando.
3. O painel aparece fixo na faixa à direita, logo abaixo da barra, com rolagem própria se não couber.
4. Ao fechar, a UI avisa `{ cover: false, beside: false }` e a página volta à largura toda.

Com o painel aberto, clicar na página não fecha o painel (os cliques vão para a página, que é outro processo). Fecha com o X, Esc (com o foco na UI) ou o mesmo botão.

A largura mínima da janela é 880 px, então a página nunca fica com menos de 544 px ao lado do painel.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| O canal IPC falha | Toast de erro, como antes | Nada novo |

**Acessibilidade:** os painéis não mudaram de conteúdo nem de ordem de foco; Esc continua fechando.

**Textos:** nenhum novo.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `layout.ts` (`SIDE_PANEL_WIDTH`), `channels.ts` (`PageOverlay`), `schemas.ts`, `glove-api.ts` | Largura da faixa, fonte única para principal e CSS; novo formato do canal |
| `application` | `tab-manager.ts` (`setOverlay`), `ports.ts` (`TabSurface.setSidePanel`), `tab-record.ts` (`ensureRoomForTab` saiu do gerenciador para caber no limite de linhas) | Cobrir tira a view; painel ao lado só encolhe |
| `infrastructure` | `electron/tab-surface.ts` | Largura da view menos a faixa; só a view na janela é redimensionada, as de fundo acertam o tamanho ao aparecer |
| `ui` | `shared/use-page-overlay.ts` (`overlayOf`), `app/App.tsx`, `main.tsx`, `styles/panels.css`, `styles/page-states.css` | Classifica os motivos (painel da barra × cobre), painel fixo na faixa, foto acompanha a página encolhida |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `ui:set-overlay` | `{ cover: boolean, beside: boolean }` (`strictObject`) | `Result<{ snapshot: string \| null }, GloveError>` | entrada inválida |

Antes a entrada era um `boolean`. A foto só é tirada quando `cover` passa a valer com uma página na janela.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou à UI? | Não. O canal já existia; a entrada continua validada no principal. A página não sabe que há um painel, só que a janela ficou mais estreita (como ao redimensionar). |
| Pede permissão sensível? | Não. |
| Impacto de memória/CPU | Nenhum processo novo. Abrir um painel da barra deixa de capturar a página em JPEG (~100–200 kB em base64 pelo IPC); custa um relayout da página ao abrir e outro ao fechar. A página continua desenhando enquanto o painel está aberto, como já desenharia sem ele. |
| Algum dado vai para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04, CA-05 | Painel ao lado não tira a view nem tira foto; cobrir tira e mantém a faixa | `src/main/application/tab-manager.test.ts` |
| CA-01, CA-04 | Classificação dos motivos | `src/ui/shared/use-page-overlay.test.ts` |
| Entrada do canal | Só `{ cover, beside }` booleanos | `src/contracts/schemas.test.ts` |
| CA-01, CA-02, CA-03 | Página continua na janela, encolhe 336 px, segue desenhando quadros e volta ao fechar | `tests/e2e/overlay.spec.ts` |
| CA-04 | Histórico tira a página da janela | `tests/e2e/overlay.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `contracts` e `application`
- [x] `infrastructure`
- [x] `ui`
- [x] Testes dos critérios de aceite
- [x] BUG-001, ADR-0019, requisitos e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como manter a página viva com o painel aberto | A: painel numa `WebContentsView` própria por cima da página; B: foto atualizada várias vezes por segundo; C: página encolhe e o painel fica ao lado | C (ADR-0019): nenhum processo novo e nenhuma captura contínua |
| 2 | Diálogos de permissão/protocolo e sugestões também sem foto? | Empurrar a página para baixo pela altura do diálogo ou da lista | Fica para depois: a altura varia e a lista de sugestões muda a cada tecla, o que faria a página pular enquanto se digita |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
