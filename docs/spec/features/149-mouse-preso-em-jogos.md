# FEAT-149 — Jogos do navegador prendem o mouse e as teclas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/149-mouse-preso-em-jogos` |
| **Requisitos** | RF-PRM-06 |
| **Pilar principal** | Segurança (permissões) |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-11 |

## 1. Problema

Jogos de tiro e de câmera livre no navegador, e os serviços de jogo na nuvem (GeForce NOW, Xbox Cloud Gaming), prendem o mouse com a Pointer Lock API e as teclas com a Keyboard Lock API. O Glove negava as duas: o `permission-gate.ts` nega toda permissão sem regra, e `pointerLock` e `keyboardLock` não tinham regra. A página recebia `SecurityError` e o cursor saía da tela ao girar a câmera (conferido no Electron 45.6.1, item 1 de [PROPOSTAS-GAMERS.md](../../PROPOSTAS-GAMERS.md)).

## 2. Objetivo e fora de escopo

**Objetivo:** `pointerLock` e `keyboardLock` liberadas sem pergunta, como no Chrome e no Firefox, em todas as janelas e também em iframe (os sites de jogos põem o jogo num iframe).

**Fora de escopo:**
- Aviso "Pressione Esc para soltar o mouse". O Electron não mostra o balão do Chrome, e a interface do Glove fica atrás da página (e escondida em tela cheia), então o aviso pediria uma camada nova por cima da página. O Esc solta o mouse sozinho (conferido, CA-02), e trocar de aba ou de programa também. Fica no TODO como P3.
- Segurar Esc para sair da tela cheia com as teclas presas: o Electron sai da tela cheia no primeiro Esc mesmo com o Esc preso, o que é mais seguro; o jogo na nuvem só não recebe o Esc em tela cheia.

## 3. Histórias de usuário

- Como **quem joga no navegador**, quero **que o mouse fique preso no jogo** para **girar a câmera sem o cursor sair da tela**.
- Como **quem joga na nuvem**, quero **que as teclas do jogo cheguem ao jogo em tela cheia**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página com jogo | Depois de um clique, ela pede `requestPointerLock()` | O mouse fica preso, sem diálogo | unitário + E2E |
| CA-02 | Mouse preso | O usuário aperta Esc | O mouse é solto | E2E |
| CA-03 | Mouse preso | O usuário vai para outra aba | O mouse é solto e continua solto ao voltar | E2E |
| CA-04 | O jogo num iframe | O iframe pede o mouse preso | É liberado sem diálogo | unitário |
| CA-05 | Uma página | Ela pede `navigator.keyboard.lock()` | A promessa resolve (as teclas só ficam presas em tela cheia, regra do Chromium) | unitário + E2E |

## 5. Comportamento e interface

Nada novo na interface. O Chromium continua exigindo um gesto do usuário para prender o mouse e só prende as teclas em tela cheia; um iframe `sandbox` precisa de `allow-pointer-lock`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `infrastructure/electron` | `permission-gate.ts` | `pointerLock` e `keyboardLock` entram em `'allow'`, ao lado de `fullscreen` |

Nenhum IPC novo.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não |
| Grava algo em disco? | Não |
| Expõe algo novo à página? | Só o movimento relativo do mouse enquanto preso, como em qualquer navegador; nada que identifique o aparelho |
| Permissão sensível? | Liberada sem pergunta, como no Chrome e no Firefox; gesto obrigatório e Esc sempre solta |
| Memória/CPU | Zero: duas entradas a mais numa tabela consultada só quando a página pede. Sem benchmark, porque nada roda em repouso |
| Log | Nada |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04, CA-05 | Política e pedido de iframe | `src/main/infrastructure/electron/permission-gate.test.ts` |
| CA-01, CA-02, CA-03, CA-05 | Mouse preso, Esc, troca de aba, teclas | `tests/e2e/pointer-lock.spec.ts` (falha na `develop` antes da mudança) |

## 9. Tarefas

- [x] Spec
- [x] Código e testes
- [ ] Homologação no Windows: um jogo de tiro no navegador e o GeForce NOW ou o Xbox Cloud Gaming
