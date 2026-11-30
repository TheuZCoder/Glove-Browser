# FEAT-118 — Dica da aba com memória e "Suspender"

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/118-dica-da-aba` |
| **Requisitos** | RF-RES-19 (novo), RF-RES-05, RF-RES-01 |
| **Pilar principal** | Leveza |
| **Fase do TODO** | Fase 20 (item 10 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | ADR-0019 (o que pode ou não cobrir a página) |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

A memória de cada aba só aparece no gerenciador de tarefas (FEAT-031), que quase ninguém abre. Parar o mouse numa aba mostrava só o `title` nativo com o endereço. Quem tem uma aba pesando 400 MB não fica sabendo.

## 2. Objetivo e fora de escopo

**Objetivo:** meio segundo com o mouse (ou o foco do teclado) numa aba abre uma dica com o título inteiro, o site e quanto ele gasta de memória agora, com um botão "Suspender" para a aba de fundo. A aba suspensa diz "Suspensa: não gasta memória".

**Fora de escopo:**
- Atualizar o número com a dica aberta: é lido uma vez, ao abrir.
- Miniatura da página na dica: exigiria capturar a página.

## 4. Critérios de aceite

- **CA-01** — Com o mouse parado meio segundo numa aba, a dica mostra o título inteiro, o site e "Este site: N MB". Abas do mesmo site dividem um processo (FEAT-064): a dica diz "Este site, em K abas: N MB" em vez de inventar um número por aba.
- **CA-02** — "Suspender" na dica de uma aba de fundo suspende a aba; a aba ativa e a nova guia não têm o botão.
- **CA-03** — A aba suspensa mostra "Suspensa: não gasta memória".
- **CA-04** — A dica abre também com o foco do teclado na aba e é lida como descrição dela (`aria-describedby`); Esc fecha. O botão é só para o mouse, como o fechar da aba: pelo teclado, o menu da aba (Shift+F10) ganhou "Suspender (libera a memória)".
- **CA-05** — A dica cabe na altura da barra de ferramentas: não fica atrás da página e não pede foto dela (a página não congela).

## 6. Design técnico

- `domain/resources/task-list.ts`: `tabMemoryOf(alvo, janelas, métricas, pidOf)` acha o processo da aba e conta as abas de todas as janelas no mesmo processo.
- Canal `tasks:tab-memory` (id da aba da janela que pergunta) → `TabMemory | null`, com o `windowId` para "Suspender" usar `tasks:suspend`, o mesmo do gerenciador de tarefas.
- `domain/tab-menu`: item `suspend`, desligado na aba ativa, na suspensa e na nova guia.
- UI: `use-tab-card.ts` (atraso de 500 ms, 150 ms de folga para o mouse passar da aba à dica, uma leitura por abertura), `TabCard.tsx`, e o teclado da faixa foi para `use-tab-keys.ts`. O `title` nativo da aba saiu.

## 7. Privacidade, segurança e recursos

- **Privacidade e segurança:** a dica só pergunta pelas abas da própria janela; no modo tela compartilhada, as outras abas já chegam mascaradas (sem título e sem endereço).
- **Memória/CPU:** zero em repouso; uma chamada a `app.getAppMetrics` por dica aberta.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | `tabMemoryOf`: processo dividido, mesma id em outra janela, suspensa | `domain/resources/task-list.test.ts` |
| Unitário | Item "Suspender" do menu e o comando | `domain/tab-menu/tab-menu.test.ts`, `application/tab-manager.pin.test.ts` |
| E2E | CA-01 a CA-05 | `tests/e2e/tab-card.spec.ts` |

## 11. Homologação

- [ ] No Windows, com um vídeo do YouTube numa aba de fundo, parar o mouse sobre ela, ver a memória e suspender pela dica
- **Homologado por / data:**

## Histórico

- 2026-11-30 — Implementado a pedido do Matheus (item 10 da 4ª rodada).
