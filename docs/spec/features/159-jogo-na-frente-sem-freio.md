# FEAT-159 — O orçamento de CPU não freia o jogo da frente

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/159-jogo-na-frente-sem-freio` |
| **Requisitos** | RF-RES-09 (alterado) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-14 |

## 1. Problema

O orçamento de CPU por site (FEAT-053) freia 4× a aba que passa de 60% de um núcleo por 30 s no Equilíbrio (30% no Economia e no modo jogo). Um jogo em WebGL ou o jogo na nuvem passa disso o tempo todo: depois de 30 s de partida, o jogo fica lento e aparece o aviso "CPU limitada". Um clique libera o site para sempre, mas a primeira partida já foi estragada. Item 6 de [PROPOSTAS-GAMERS.md](../../PROPOSTAS-GAMERS.md).

## 2. Objetivo e fora de escopo

**Objetivo:** a aba da frente da janela com o foco não acumula pontos no orçamento enquanto parece um jogo:
- a janela está em tela cheia (do jogo, do vídeo ou F11);
- a página prendeu o mouse (FEAT-149) desde que abriu;
- o site está na lista do controle virtual (FEAT-152).

Ao sair dessa condição (outra aba, outro programa na frente, saiu da tela cheia), a contagem recomeça do zero. Um minerador numa aba de fundo, ou numa página comum na frente, continua sendo freado.

**Fora de escopo:**
- Controle físico (gamepad) em uso: o Chromium não avisa o processo principal, e perguntar à página a cada medição custaria CPU. Jogo com controle quase sempre está em tela cheia.
- Saber quando o mouse foi solto: o Chromium não avisa. A marca vale até a aba ir para outra página, e só pesa com a aba na frente e a janela com o foco.

## 3. Histórias de usuário

- Como **quem joga no navegador ou na nuvem**, quero **que o Glove não deixe o jogo lento no meio da partida** sem eu ter de liberar o site antes.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Aba da frente, janela com o foco, mouse preso, CPU acima do limite | Várias medições | Nunca é freada nem acumula pontos; ao deixar de ser jogo, a contagem começa do zero | unitário · E2E |
| CA-02 | Aba vizinha do mesmo processo (mesmo site, FEAT-064) que o jogo | Passa do limite | Não é freada: o freio valeria para o processo do jogo | unitário |
| CA-03 | Página comum na frente, sem tela cheia nem mouse preso | Passa do limite por 30 s | Continua freada, como antes | E2E (`cpu-budget.spec.ts`) |

## 5. Comportamento e interface

Nada novo na tela. A medição a cada 10 s já lê a aba da frente de cada janela; agora também pergunta à janela se tem o foco e se está em tela cheia, e ao registro do mouse preso. O portão de permissões marca a aba quando libera `pointerLock`; a marca sai quando a aba vai para outra página (`WeakSet`, a aba fechada sai sozinha).

**Textos:** nenhum.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `resources/cpu-budget.ts` (`isPlaying`, `shareProtectionByProcess`) | Jogo não acumula pontos; protege o processo inteiro |
| `infrastructure` | `electron/pointer-lock-use.ts` (novo), `electron/permission-gate.ts` | Lembrar a página que prendeu o mouse |
| `composition` | `cpu-budget.ts`, `resource-guards.ts` | Calcular "jogo na frente" na medição |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Vale igual em toda janela. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. Uma página poderia prender o mouse para escapar do freio, mas isso exige gesto do usuário, aparece na tela e só vale com a aba na frente e a janela com o foco. |
| Impacto esperado de memória/CPU e como será medido | Zero em repouso: nenhum ouvinte novo fora a marca na aba que prendeu o mouse; na medição a cada 10 s, três leituras baratas da janela. |
| Algum dado pode ir para log? Qual? | Nada novo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | jogo não acumula e recomeça do zero | `src/main/domain/resources/cpu-budget.test.ts` |
| CA-01 | página pesada com o mouse preso não mostra "CPU limitada" (falha sem a correção) | `tests/e2e/cpu-budget-game.spec.ts` |
| CA-02 | vizinha do mesmo processo protegida | `src/main/domain/resources/cpu-budget.test.ts` |
| CA-03 | minerador continua freado | `tests/e2e/cpu-budget.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: `isPlaying` e proteção por processo
- [x] `infrastructure`: marca do mouse preso
- [x] `composition`: jogo na frente na medição
- [x] Testes dos critérios de aceite
- [x] Requisito RF-RES-09 e TODO
- [ ] Homologar no Windows com um jogo WebGL e com o xCloud (30 s de partida sem "CPU limitada")

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Tela cheia de vídeo conta como jogo? | Sim · só com mouse preso | Sim: quem assiste em tela cheia também não quer o vídeo freado, e a condição já exige a aba na frente com o foco. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-14 | Criação e implementação |
