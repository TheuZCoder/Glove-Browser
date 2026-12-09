# FEAT-146 — Lista dos atalhos de teclado nas configurações

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/146-lista-de-atalhos` |
| **Requisitos** | RF-NAV-42, RNF-A11Y-01 |
| **Pilar principal** | Recursos (usabilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de interface e acessibilidade, a pedido do Matheus · 2026-12-09 |

## 1. Problema

O Glove tem 42 comandos com atalho de teclado, mas o único lugar em que alguns aparecem é a dica de um botão (Ctrl+T, Ctrl+H, Ctrl+Shift+M). Os demais não aparecem em lugar nenhum da interface: Ctrl+Shift+X (cortar a rede da aba), Ctrl+Shift+G (guardar as abas), Alt+Shift+P (tela compartilhada), Ctrl+Shift+S (capturar a página), Ctrl+Alt+R (modo leitura), Ctrl+Shift+PgUp/PgDn (mover a aba). Quem procura "atalho" ou "teclado" na busca das configurações recebe "Nenhuma configuração encontrada".

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Lista dos atalhos nas configurações, achada pela busca** | **Escolhido.** Uso real: atalho é como se usa um navegador no dia a dia, e vários do Glove (cortar rede, guardar abas, tela compartilhada) não existem em outros navegadores, então ninguém os adivinha. Ajuda de fato: buscar "zoom" ou "modo mini" nas configurações mostra a tecla; verificar buscando "teclado". Viável: só UI, sem IPC, sem dependência, sem nada residente. Não trivial: torna fácil achar funções que o Glove já tem. |
| Abrir o arquivo baixado com um clique no painel de downloads | Descartado: o FEAT-016 decidiu (decisão 1) só "mostrar na pasta", para um clique nunca executar um programa baixado. Mudar isso é decisão de segurança, não de interface. |
| Mensagens das páginas de erro dizerem o que fazer | Descartado: já dizem (conferir o endereço, o Wi-Fi, o proxy em Configurações → Proteção de IP; tenta de novo sozinho quando a internet volta). Mexer seria trocar palavras. |

## 2. Objetivo e fora de escopo

**Objetivo:**
- Configurações → Geral ganha a seção "Atalhos do teclado", só para ler, com os atalhos em quatro grupos (Abas, Navegação, Página, Janelas e painéis), cada um com o que faz e as teclas.
- A lista sai da mesma tabela que o principal usa para executar os atalhos: nunca mostra uma tecla que não funciona, e um atalho novo sem linha na lista faz o teste falhar.
- A busca das configurações acha a seção por "atalho", "teclado" e pelo nome de qualquer ação ("zoom", "modo mini", "imprimir").

**Fora de escopo:**
- Trocar as teclas (atalhos configuráveis): a lista é só para ler.
- Teclas dentro de um campo ou painel (Delete na busca nas abas, setas nas listas, "palavra termo" da barra, que já tem a sua seção).
- macOS: `primary` aparece como "Ctrl", porque o Glove ainda não sai para macOS (D-03).

## 3. Histórias de usuário

- Como **quem usa o teclado**, quero **ver todos os atalhos do Glove num lugar** para **usar os que eu não sabia que existiam**.
- Como **quem lembra da função e não da tecla**, quero **buscar "modo mini" nas configurações** para **achar a tecla sem procurar botão por botão**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Configurações abertas | Clica em "Atalhos do teclado" na navegação | A seção abre com o foco no título, os quatro grupos e as teclas (Ctrl+Shift+T, Ctrl+Tab ou Ctrl+PgDn, Ctrl+1 a Ctrl+8, Shift+Esc) | E2E |
| CA-02 | A tabela de atalhos do principal | Um comando tem atalho | Ele aparece em exatamente uma linha da lista; um comando novo sem linha faz o teste falhar | Unitário |
| CA-03 | Um atalho da tabela | É mostrado | Como está no teclado: "Ctrl+Alt+R", "Alt+←", "Shift+Esc", "F11"; "Ctrl++" com e sem Shift é uma tecla só | Unitário |
| CA-04 | Busca das configurações | Digita "teclado", "zoom", "modo mini", "imprimir" ou "cortar a rede" | A seção "Atalhos do teclado" aparece | Unitário + E2E |
| CA-05 | A lista mostra "Histórico: Ctrl+H" | Fecha as configurações e aperta Ctrl+H | O histórico abre | E2E |
| CA-06 | Tema claro e escuro | Seção visível | Zero violações do axe (WCAG 2.1 A/AA) | E2E |

## 5. Comportamento e interface

Seção depois de "Downloads" no grupo Geral. Cada grupo é um `h4` com uma lista de definição (`dl`): `dt` com o que o atalho faz, `dd` com as teclas em `kbd`, separadas por "ou" (teclas que fazem a mesma coisa) ou "a" (sequência Ctrl+1 a Ctrl+8). Ver capturas no PR.

**Acessibilidade:** o leitor de tela lê o nome do grupo (`aria-labelledby` na `dl`), o termo e as teclas. Nada focável dentro da lista: é texto. Teclas com contraste AA nos dois temas (axe).

**Textos:** `t.settings.keyboardShortcuts` (título, dica, grupos, rótulos por comando, "ou", "a") em `ui/i18n/pt-BR/keyboard-shortcuts.ts`; palavras-chave da busca montadas a partir dos rótulos.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `keyboard-shortcuts.ts` (novo) | `BrowserCommand` e a tabela `SHORTCUTS`, movidas do domínio sem mudança, para a UI ler a mesma tabela |
| `domain` | `shortcuts.ts` | Fica só com `commandForKey`, que lê a tabela de `contracts` |
| `ui` | `features/settings/keyboard-shortcuts.ts` (novo) | Grupos, `formatShortcut`, `keysOf`, `commandsMissingFromList` (funções puras) |
| `ui` | `features/settings/KeyboardShortcutsSection.tsx` (novo), `settings-catalog.ts`, `settings-sections.tsx` | A seção no catálogo |
| `ui` | `app/styles/keyboard-shortcuts.css` (novo) | Linhas e teclas; só borda e fundo, cores em `light-dark()` |

Mover a tabela para `contracts` segue o padrão de `contracts/search-shortcuts.ts` (atalhos prontos que o principal usa e a UI lista).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou à UI via IPC? | Não: a lista é texto fixo, montado na UI a partir de `contracts`. |
| Permissão sensível? | Não. |
| Impacto de memória/CPU | Nenhum residente ou periódico: a seção só existe com as configurações abertas (cerca de 40 linhas de texto). JavaScript da UI 389,4 → 395,9 kB sem compressão (+6,5 kB, os textos e a tabela), lido do disco só ao abrir o Glove. Não medido com o benchmark porque não toca em abas, páginas nem no principal em execução. |
| Algo vai para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-02, CA-03, CA-04 | Unitário | `src/ui/features/settings/keyboard-shortcuts.test.ts` |
| CA-01, CA-04, CA-05, CA-06 | E2E | `tests/e2e/keyboard-shortcuts-list.spec.ts` |
| Atalhos continuam funcionando | Unitário existente | `src/main/domain/shortcuts.test.ts` |

## 9. Tarefas

- [x] Spec com "Por que vale a pena"
- [x] `contracts`: tabela de atalhos compartilhada
- [x] `ui`: seção, grupos, formatação e busca
- [x] Testes dos critérios de aceite
- [x] Requisito RF-NAV-42 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Onde mostrar a lista | Seção das configurações · página própria com atalho (Ctrl+/) | Seção das configurações: a busca já existe e acha pelo nome da ação; página própria seria mais código e mais uma tecla para decorar (YAGNI) |
| 2 | Uma tabela ou duas | Lista à parte na UI · mesma tabela do principal | Mesma tabela, em `contracts`: a lista nunca fica desatualizada |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Conferir no Windows que as teclas da lista funcionam (Ctrl+Shift+X, Ctrl+Shift+G, Alt+Shift+P)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-09 | Criação e implementação |
