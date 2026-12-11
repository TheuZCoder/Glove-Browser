# FEAT-151 — Modo jogo

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/151-modo-jogo` |
| **Requisitos** | RF-RES-25 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-11 |

## 1. Problema

Quem joga deixa o Glove aberto atrás, com Discord, uma live, um guia e muitas abas. Sem minimizar a janela, as abas de fundo seguem o tempo normal do perfil (congelar em 5 min e suspender em 30 min no Equilíbrio), e um download grande ou uma checagem de atualização pode subir o ping no meio da partida. Item 2 de [PROPOSTAS-GAMERS.md](../../PROPOSTAS-GAMERS.md).

## 2. Objetivo e fora de escopo

**Objetivo:** um botão na barra e Alt+Shift+G ligam o "Modo jogo", em todas as janelas. Ligado:
- as abas de fundo congelam **na hora**, com as exceções de sempre (som, chamada, fixada, carregando, página que manda notificações);
- valem as regras do perfil Economia (congelar em 1 min, suspender em 5 min, orçamento de CPU de 30% e dieta de página), seja qual for o perfil escolhido, e com isso a prioridade baixa do FEAT-150 também;
- os downloads em andamento são pausados; ao desligar, continuam os que o modo pausou;
- as checagens de atualização do Glove e das listas de filtros esperam o fim da partida;
- o botão vira "Jogando", para o usuário lembrar que está ligado.

O estado fica só na memória: fechar o Glove desliga.

**Fora de escopo:**
- Ligar sozinho quando um jogo abre: no Windows pede uma API nativa (`SHQueryUserNotificationState`) e uma dependência nova; vigiar a lista de processos foi descartado (custa CPU e olha programas de fora do Glove). Fica no TODO como P3, começando por spike.
- Suspender todas as abas de fundo de uma vez: congelar já leva a CPU delas a zero; a suspensão (que libera a RAM) vem pelo prazo do Economia, 5 min. Suspender tudo na hora faria a pessoa recarregar cada aba ao voltar.
- Download que começa com o modo ligado: não é pausado, porque foi o usuário que pediu agora.
- Nova configuração ou aviso nas configurações: é um botão de ligar e desligar.

## 3. Histórias de usuário

- Como **quem joga com o Glove aberto atrás**, quero **um botão que deixe o navegador quieto** para **o jogo ter a CPU, a RAM e a rede**.
- Como **quem ouve uma live ou está numa chamada enquanto joga**, quero **que essas abas continuem rodando**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Qualquer aba | Alt+Shift+G ou o botão | O modo liga em todas as janelas; o botão fica pressionado e diz "Jogando" | E2E |
| CA-02 | Uma aba de fundo comum | O modo liga | Ela congela na hora; aberta, volta a rodar | unitário + manual |
| CA-03 | Modo ligado | Alt+Shift+G ou o botão de novo | O modo desliga e o botão volta ao normal | E2E |
| CA-04 | Um download em andamento | O modo liga | Ele é pausado | unitário |
| CA-05 | Downloads pausados pelo modo | O modo desliga | Continuam só os que ele pausou, nas janelas ainda abertas | unitário |
| CA-06 | Qualquer perfil, inclusive Desempenho | O modo está ligado | Valem as regras do Economia; a economia na bateria não aparece como ativa por isso | unitário |
| CA-07 | Modo ligado | Vence a checagem de atualização ou das listas | Ela espera e acontece depois que o modo desliga | unitário |

## 5. Comportamento e interface

Botão com o ícone de controle à direita do modo tela compartilhada, com dica "Modo jogo (Alt+Shift+G): …". Ligado, mostra "Jogando" em verde, como o "Apresentando" do FEAT-061. O atalho aparece na lista de atalhos (FEAT-146), no grupo das janelas.

**Acessibilidade:** botão com `aria-pressed`, nome "Modo jogo", alvo de 24 px (FEAT-127).

**Textos:** `toolbar.gameMode`, `toolbar.gameModeShortcut`, `toolbar.gameModeOn`, `keyboardShortcuts.labels['toggle-game-mode']`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `browser-state.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts`, `keyboard-shortcuts.ts` | `gameMode` no estado, canal `browser:toggle-game-mode`, Alt+Shift+G |
| `domain` | `resources/game-mode.ts` | Modo ligado → perfil Economia |
| `application` | `download-list.ts`, `update-service.ts` | `pauseAll()`; checagem `postponed` espera e tenta de novo |
| `composition` | `game-mode.ts`, `resource-guards.ts`, `blocking.ts` | Ligar e desligar; o perfil efetivo; a checagem das listas espera |
| `ui` | `Toolbar.tsx`, `toolbar.css` | Botão e o "Jogando" |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não; adia as que já existem |
| Grava algo em disco? | Não: só na memória |
| Expõe algo novo à página? | Não |
| Memória/CPU | Negativo enquanto ligado: CPU das abas de fundo → ~0 na hora, RAM liberada pela suspensão em 5 min. Desligado, nada roda: são ações de uma vez ao ligar e ao desligar. O benchmark (modo desligado) não muda; com 20 abas comuns no fundo, a suspensão do Economia libera ~250 MB ou mais (13 MB por página simples, mais nas pesadas) |
| Log | Só falha ao congelar, sem endereço |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03 | Atalho e botão (o Chromium não congela sob o Playwright: CA-02 fica no unitário e na homologação) | `tests/e2e/game-mode.spec.ts` |
| CA-02, CA-04, CA-05 | Ligar e desligar | `src/main/composition/game-mode.test.ts`, `src/main/application/download-list.test.ts` |
| CA-06 | Perfil efetivo | `src/main/domain/resources/game-mode.test.ts` |
| CA-07 | Atualização adiada | `src/main/application/update-service.test.ts` |

## 9. Tarefas

- [x] Spec
- [x] Código e testes
- [ ] Homologação no Windows: com um jogo aberto, ligar o modo com o Discord em chamada e uma live tocando; conferir que as outras abas congelam (Gerenciador de Tarefas do Glove), que a chamada e a live seguem, e que um download pausa e continua ao desligar
