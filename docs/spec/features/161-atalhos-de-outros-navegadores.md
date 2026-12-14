# FEAT-161 — Atalhos de outros navegadores: downloads, limpar dados e barra de endereço

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/161-atalhos-downloads-e-limpar-dados` |
| **Requisitos** | RF-NAV-48, RF-NAV-42, RNF-A11Y-01 |
| **Pilar principal** | Recursos (usabilidade) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de interface (Claude) · 2026-12-14 |

## 1. Problema

Quem chega do Chrome, do Edge ou do Firefox aperta por hábito Ctrl+J para ver os downloads, Ctrl+Shift+Delete para limpar os dados e Alt+D ou F6 para ir à barra de endereço. No Glove nenhuma dessas teclas faz nada. Pior: sem download na sessão (ou depois de "Limpar lista") o botão de downloads some, e não há como abrir a lista para ver que ela está vazia. "Limpar dados de navegação" fica três cliques adentro (Configurações → Privacidade → rolar).

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Atalhos que todo navegador tem: Ctrl+J, Ctrl+Shift+Delete, Alt+D e F6** | **Escolhido.** Uso real: são teclas de memória muscular de quem vem de outro navegador, usadas todo dia; ajuda de fato: Ctrl+J abre os downloads (mesmo sem nenhum, com um aviso que explica), Ctrl+Shift+Delete leva direto a "Limpar dados" (antes 3 cliques e rolagem), Alt+D/F6 levam à barra; viável: tabela de atalhos + 2 eventos para a UI, sem dependência nem nada residente; não trivial: torna achável uma função escondida (downloads sem botão) e corta um fluxo de privacidade frequente. |
| Histórico: marcar várias linhas e apagar de uma vez | Descartado por agora: útil, mas grande (seleção, teclado, IPC em lote) e já há "Apagar o histórico de *site*" (FEAT-156) e "Limpar dados" por período, que cobrem os casos mais comuns. |
| Shift+Delete apaga uma sugestão do histórico na barra de endereço | Descartado: pouca gente conhece o gesto nos outros navegadores; o FEAT-156 já apaga o histórico de um site. |

Como verificar: abrir o Glove sem baixar nada e apertar Ctrl+J (a lista abre com o aviso e Esc fecha); apertar Ctrl+Shift+Delete numa página (as configurações abrem em "Limpar dados de navegação"); apertar Alt+D ou F6 numa página (o cursor vai para a barra).

## 2. Objetivo e fora de escopo

**Objetivo:** as quatro teclas fazem no Glove o que fazem nos navegadores mais usados, aparecem na lista de atalhos das configurações (FEAT-146) e o botão de downloads mostra "Ctrl+J" no balão.

**Fora de escopo:**
- Uma página própria de downloads (a lista continua sendo o painel da barra, da sessão).
- Ctrl+Shift+Delete abrir um diálogo próprio: a seção das configurações já é o formulário completo.
- F6 alternar entre barra e página em ciclo, como no Chrome: aqui só vai à barra (Tab ou clique voltam à página).

## 3. Histórias de usuário

- Como **quem veio do Chrome**, quero **apertar Ctrl+J** para **ver meus downloads sem procurar o botão**.
- Como **quem limpa os rastros com frequência**, quero **Ctrl+Shift+Delete** para **chegar a "Limpar dados" sem passar por três telas**.
- Como **quem navega pelo teclado**, quero **Alt+D ou F6** para **ir à barra de endereço como estou acostumado**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Nenhum download na sessão | Ctrl+J (na página ou na barra) | A lista de downloads abre com "Nenhum download nesta sessão…", sem "Limpar lista", foco no fechar; Esc fecha e o botão volta a sumir | E2E |
| CA-02 | Uma página aberta | Ctrl+Shift+Delete | Configurações abrem em "Limpar dados de navegação": título com foco, na tela, item marcado na navegação lateral | E2E |
| CA-03 | Configurações abertas com uma busca que esconde a seção | Ctrl+Shift+Delete | A busca é limpa e a página rola até a seção | E2E |
| CA-04 | Depois do atalho, as configurações foram fechadas | Abrir pelo botão de engrenagem | Abrem no topo, como antes | E2E |
| CA-05 | Uma página com foco | Alt+D ou F6 | Foco na barra de endereço | E2E |
| CA-06 | Tema claro e escuro | Lista vazia aberta | Zero violações do axe | E2E |
| CA-07 | — | AltGr+D (Ctrl+Alt+D), Shift+F6, Shift+Delete, Ctrl+Delete | Nada do Glove: ficam com a página | unitário |
| CA-08 | Lista de atalhos | Abrir Configurações → Atalhos | "Downloads" (Ctrl+J), "Limpar dados de navegação" (Ctrl+Shift+Delete) e a barra com Ctrl+L, Alt+D, F6; a busca acha por "downloads" e "limpar dados" | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A tecla chega ao `before-input-event` do principal (página ou UI), que acha o comando na tabela `SHORTCUTS`.
2. `open-downloads` e `open-clear-data` mandam um evento sem dados à UI da janela, que recebe o foco (`showInUi`), como Ctrl+H.
3. Ctrl+J: o painel de downloads abre (mesmo vazio) e o foco vai ao primeiro botão da lista, ou ao fechar se vazia. Só o atalho move o foco; o clique e a abertura automática num download novo não mudam.
4. Ctrl+Shift+Delete: a página de configurações abre (ou continua aberta), limpa uma busca que esconda a seção, rola até "Limpar dados de navegação", põe o foco no título e acende a borda (o mesmo salto do FEAT-083).
5. Alt+D e F6: o mesmo `focus-address` de Ctrl+L.

"Limpar lista" agora fecha o painel explicitamente; antes fechava porque a lista ficava vazia.

**Estados de erro:** não há; teclas sem janela não fazem nada.

**Acessibilidade:** o painel continua `role="dialog"` com nome; o aviso de vazio é texto lido no painel; o foco entra no painel pelo atalho e Esc devolve. `alt` na tabela passa a exigir Alt **sem** Ctrl, para o AltGr dos teclados europeus continuar escrevendo.

**Textos:** `downloads.buttonTitle` ("Downloads (Ctrl+J)"), `downloads.empty`, rótulos `open-downloads` e `open-clear-data` em `keyboard-shortcuts`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `keyboard-shortcuts.ts`, `channels.ts`, `glove-api.ts` | 4 linhas na tabela, 2 comandos, 2 eventos (`browser:open-downloads`, `browser:open-clear-data`) |
| `domain` | `shortcuts.ts` | `alt` sem Ctrl/Cmd |
| `application` | `browser-commands.ts` | ações dos 2 comandos |
| `composition` | `key-input.ts` | evento para a UI |
| `preload` | `index.ts` | `onOpenDownloads`, `onOpenClearData` |
| `ui` | `Downloads.tsx`, `use-full-page.ts`, `FullPageView.tsx`, `App.tsx`, `SettingsPage.tsx`, `keyboard-shortcuts.ts`, i18n, `panels.css` | painel vazio e foco; pedido de seção (`SettingsJump`, objeto novo por pedido) que o botão de engrenagem esquece |

Eventos do principal para a UI não levam dados, então não há entrada a validar.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede? | Não. |
| Grava em disco? | Não. |
| Expõe algo novo à página ou à UI? | Dois eventos sem dados do principal para a UI da própria janela. A página não vê nada. |
| Permissão sensível? | Não. |
| Memória/CPU | Nada residente nem periódico: 4 entradas a mais na tabela que já é percorrida a cada tecla (custo desprezível) e 2 ouvintes de IPC na UI. Não mexe em consumo; benchmark não se aplica. |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..06 | E2E com tecla real (`sendInputEvent`) | `tests/e2e/browser-shortcuts.spec.ts` |
| CA-07 | `commandForKey` | `src/main/domain/shortcuts.test.ts` |
| CA-08 | `keysOf`, `sectionsMatching` | `src/ui/features/settings/keyboard-shortcuts.test.ts` |
| comandos | `executeBrowserCommand` | `src/main/application/browser-commands.test.ts` |

## 9. Tarefas

- [x] Spec
- [x] Tabela de atalhos, comandos e eventos
- [x] Painel de downloads vazio com foco pelo atalho
- [x] Configurações abertas numa seção
- [x] Testes dos critérios
- [x] Requisitos (RF-NAV-48) e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ctrl+J sem download | não fazer nada · abrir painel vazio | Painel vazio com aviso: a tecla nunca "não funciona" |
| 2 | Alt da tabela com Ctrl junto | aceitar · exigir sem Ctrl | Sem Ctrl: AltGr = Ctrl+Alt escreve caracteres em teclados europeus |

## 11. Homologação

- [ ] No Windows: Ctrl+J, Ctrl+Shift+Delete, Alt+D e F6 numa página e com o foco na barra
- [ ] AltGr+D num teclado que usa AltGr não abre nada
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-14 | Criação e implementação (rotina diária de interface) |
