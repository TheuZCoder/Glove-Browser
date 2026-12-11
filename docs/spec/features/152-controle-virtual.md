# FEAT-152 — Controle virtual: jogar na nuvem com mouse e teclado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/152-controle-virtual` |
| **Requisitos** | RF-NAV-44 (novo) |
| **Pilar principal** | Recursos (leveza) e utilidade |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | ADR-0008 (contratos IPC); depende do FEAT de `pointerLock` (item 1 de `docs/PROPOSTAS-GAMERS.md`) |
| **Autor / data** | Glove · 2026-12-11 |

## 1. Problema

Os serviços de jogo na nuvem, como o Xbox Cloud Gaming (Game Pass Ultimate), rodam na página e, na maioria dos jogos, só aceitam controle. A Microsoft liberou mouse e teclado só para uma lista pequena de jogos (26 no lançamento, em maio de 2024). Quem tem só mouse e teclado fica de fora do resto.

Hoje isso só se resolve com extensão de terceiros ([Better xCloud](https://better-xcloud.github.io/mouse-and-keyboard), [Keyboard & Mouse for Xbox xCloud](https://addons.mozilla.org/addon/keyboard-mouse-for-xbox-xcloud/)), que roda com acesso amplo às páginas. Nenhum navegador grande traz isso pronto. O Glove nem aceita extensões.

## 2. Objetivo e fora de escopo

**Objetivo:** num site que o usuário liga (opt-in), o Glove apresenta à página um controle de Xbox virtual (`navigator.getGamepads()`), movido pelo teclado e pelo mouse: WASD no analógico esquerdo, movimento do mouse no analógico direito, botões do mouse nos gatilhos. As teclas podem ser trocadas nas configurações, e a sensibilidade do mouse é ajustável.

**Fora de escopo:**
- Mais de um perfil de teclas (um por jogo). Fica para quando houver pedido.
- Roda do mouse como botão, macros, turbo, vibração.
- Celular e toque.
- Ligar sozinho em qualquer site: só nos sites que o usuário ligar.
- Prender o mouse (`pointerLock`): é o item 1 das propostas para gamers, em outro PR. Este FEAT usa o que aquele libera.

## 3. Histórias de usuário

- Como **assinante do Game Pass sem controle**, quero **jogar no Xbox Cloud Gaming com mouse e teclado** para **não precisar comprar um controle**.
- Como **quem já joga no PC**, quero **trocar as teclas e a sensibilidade do mouse** para **jogar como estou acostumado**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Site sem o controle virtual ligado (o padrão) | A página carrega | Nada do controle é carregado: nem script na página nem ouvinte de teclado | unitário + E2E |
| CA-02 | Janela normal, site qualquer | Liga "Controle virtual" no painel do escudo | O site entra na lista, a aba recarrega e a página passa a ver o controle | integração + E2E |
| CA-03 | Site ligado, página que lê `getGamepads()` | A página pede o controle pela primeira vez | Aparece no topo "Clique para jogar com mouse e teclado (Esc solta)" | E2E |
| CA-04 | Aviso na tela | Clique no aviso | O mouse fica preso, o aviso some e a página recebe `gamepadconnected` com um controle `standard` | E2E |
| CA-05 | Mouse preso | W, Espaço, clique esquerdo | Analógico esquerdo para cima (eixo 1 = −1), botão 0 (A) e botão 7 (RT) apertados; a página não recebe as teclas que viraram controle | unitário + E2E |
| CA-06 | Mouse preso | Move o mouse para a direita | Eixo 2 positivo, proporcional à velocidade e à sensibilidade; para de mexer e volta a 0 | unitário |
| CA-07 | Mouse preso | Esc | O mouse solta, todos os botões e eixos voltam a 0 e o teclado volta à página | unitário |
| CA-08 | Configurações › Controle virtual | Troca a tecla de "A" para F | A tecla F vira A; se F era de outro botão, ele fica sem tecla. Esc cancela a troca | unitário |
| CA-09 | Configurações | Sensibilidade, "Inverter eixo vertical", "Restaurar padrão" | Valem na próxima carga da página e ficam salvos | unitário |
| CA-10 | Janela privada ou Tor | Abre o painel do escudo ou carrega um site ligado | A opção não aparece e o controle não é montado: a lista é gravada em disco, e a janela Tor não deve mostrar controle nenhum à página | unitário + E2E |
| CA-11 | Entrada inválida pelo IPC (tecla Esc, botão desconhecido, sensibilidade fora de 1–100) | A UI manda | O roteador rejeita | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. No xbox.com/play, o usuário abre o painel do escudo e liga "Controle virtual (mouse e teclado)". A aba recarrega.
2. Ao abrir um jogo, a página começa a pedir o controle. O Glove mostra o aviso no topo da página.
3. Clique no aviso: o mouse fica preso e o controle virtual "conecta".
4. Esc solta o mouse (o Chromium sempre solta com Esc). O controle fica parado e o aviso volta, para continuar com um clique.

**Teclas padrão** (o padrão das extensões de tiro em primeira pessoa):

| Controle | Tecla | Controle | Tecla |
|---|---|---|---|
| Analógico esquerdo | W A S D | A | Espaço |
| Analógico direito | movimento do mouse | B | C |
| LT / RT | botão direito / esquerdo do mouse | X | R |
| LB / RB | Q / E | Y | F |
| L3 (apertar analógico esquerdo) | Shift esquerdo | R3 | V |
| View / Menu | Tab / Enter | Xbox (guia) | G |
| Direcional | setas | Analógico direito por tecla | sem tecla (opcional) |

Esc não pode ser usada: é a saída do mouse preso.

**Mouse → analógico direito:** a velocidade do mouse (pixels por milissegundo) vezes a sensibilidade (1–100, padrão 50) vira a inclinação do analógico, limitada a 1. Um mínimo de 0,2 sai sempre que há movimento, para vencer a zona morta dos jogos. Sem movimento por 50 ms, o analógico volta ao centro.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| A página não deixa prender o mouse | O aviso continua; o controle não liga | nenhum (é da página) |
| Preferência salva inválida | Volta ao padrão de teclas | o de preferências |

**Acessibilidade:** a troca de tecla é um botão por controle ("Trocar tecla de A"); ao apertar, o botão anuncia "Aperte uma tecla ou um botão do mouse"; Esc cancela; foco continua no botão.

**Aviso:** o uso em jogos online pode ser visto como trapaça por alguns jogos (como acontece com adaptadores do tipo XIM). O texto da configuração diz isso.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `contracts/virtual-gamepad.ts` | Controles, teclas padrão, `VirtualGamepadSettings`, validação e o canal síncrono |
| `domain` | `domain/virtual-gamepad/virtual-gamepad.ts` | Ligar/desligar o site, trocar tecla (sem repetir), normalizar o salvo |
| `composition` | `composition/virtual-gamepad.ts` | IPC da UI, resposta síncrona do script da aba |
| `infrastructure` | `infrastructure/electron/virtual-gamepad.ts` | `ipcMain.on` síncrono, só do documento principal |
| `infrastructure` | `infrastructure/electron/virtual-gamepad-page.ts` | O script do controle no mundo da página, montado como texto no principal |
| `preload/page` | `virtual-gamepad.ts` | Pergunta ao Glove; só com o site ligado recebe o script e o roda no mundo da página |
| `ui` | painel do escudo, `settings/VirtualGamepadSection.tsx`, `virtual-gamepad-keys.ts` | Interruptor, lista de sites, teclas, sensibilidade |

### 6.2 Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `blocker:toggle-virtual-gamepad` | nada (site da aba ativa) | `void` |
| `settings:remove-virtual-gamepad-site` | site | `void` |
| `settings:set-virtual-gamepad` | `{ bindings, sensitivity, invertY }` validado | `void` |
| `glove-virtual-gamepad:start` (síncrono, aba) | nada; o site vem do quadro que o Chromium conhece | o script pronto ou `null` |

### 6.3 Dados persistidos

Preferências versão 28: `virtualGamepadSites` (lista de sites, como as outras) e `virtualGamepad` (teclas, sensibilidade, eixo invertido). Valor salvo inválido volta ao padrão sem derrubar o resto. A janela privada não muda nada.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? | Só as preferências acima, pela janela normal. |
| Expõe algo à página? | Só nos sites ligados: um controle a mais em `getGamepads()`. Isso revela à página que há um controle; num site que o usuário ligou para jogar, é o esperado. O script não fala com o Glove: lê teclado e mouse da própria página. As configurações chegam prontas do processo principal, e o site vem do quadro, não do que a página diz. |
| Permissão sensível? | Usa `pointerLock`, liberado pelo item 1 (pede um clique do usuário e sai com Esc). |
| Memória/CPU | Fora dos sites ligados: um pedido síncrono curto por documento principal, sem script na página, sem ouvintes. Nos ligados: alguns ouvintes de teclado e mouse e um objeto de controle; nenhum relógio ou laço próprio (o estado é montado quando a página chama `getGamepads()`). Medido (benchmark, contêiner): a 1ª versão, com o código do controle dentro do script das abas, custava ~0,25 MB por aba (30 abas: 659 → 670 MB, 3 rodadas); com o script montado no principal e mandado só aos sites ligados, 30 abas 659,3 × 659,7 MB, 10 abas 429,5 × 427,4 MB, partida e carga de JS no ruído. |
| Log | Nenhum. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-05..07 | Teclas, mouse, Esc, eixo invertido | `src/main/infrastructure/electron/virtual-gamepad-page.test.ts` |
| CA-08, CA-09 | Troca de tecla, normalização | `src/main/domain/virtual-gamepad/virtual-gamepad.test.ts` |
| CA-11 | Esquemas | `src/contracts/schemas.test.ts` |
| CA-01..04, CA-10 | Página de teste que lê `getGamepads()` | `tests/e2e/virtual-gamepad.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] contracts + domain + preferências v28
- [x] script da página + preload
- [x] composição e IPC
- [x] UI: painel do escudo e configurações
- [x] Testes, benchmark e documentação (requisitos, TODO, README)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ligado por padrão no xbox.com? | sim / opt-in | Opt-in (pedido do Matheus: nada carregado em sites que não usam) |
| 2 | As teclas que viram controle chegam à página? | sim / não | Não, enquanto o mouse está preso: evita o jogo receber as duas coisas nos títulos que já aceitam teclado |

## 11. Homologação

- [ ] Xbox Cloud Gaming no Windows com um jogo sem suporte a teclado
- [ ] Sem regressão no benchmark
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-11 | Criação |
