# FEAT-162 — Barra de favoritos

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/162-barra-de-favoritos` |
| **Requisitos** | RF-DAT-15 |
| **Pilar principal** | Recursos (usabilidade) |
| **Fase do TODO** | Fase 18 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Rotina diária de novas funções (Claude) · 2026-12-14 |

## 1. Problema

Para abrir um site favorito, a pessoa precisa abrir a página de favoritos (Ctrl+Shift+O), achar o item e clicar, ou começar a digitar na barra. Quem usa os mesmos cinco ou dez sites todo dia (e-mail, banco, trabalho) faz isso dezenas de vezes. Todo outro navegador tem uma barra de favoritos de um clique; o Glove deixou ela de fora no FEAT-020 "para não pesar em toda janela", com a nota "pode vir depois, se pedirem".

## Por que vale a pena

Candidatos avaliados com o filtro da rotina (uso real, ajuda de fato, viável, não trivial):

| Candidato | Resultado |
|---|---|
| **Barra de favoritos, desligada por padrão (Ctrl+Shift+B ou Configurações)** | **Escolhido.** Uso real: abrir os mesmos sites é o gesto mais repetido do dia; ajuda de fato: um clique em vez de abrir uma página e procurar; pastas abrem um menu, e quem já importou os favoritos de outro navegador encontra a pasta na barra; viável: a árvore já existe no SQLite, a barra lê só a raiz e os menus nativos são montados no clique; desligada, não custa nada; não trivial: fluxo novo em toda janela, com preferência, atalho, layout da página, IPC e menu. |
| "Copiar link para o trecho selecionado" (`#:~:text=`) no menu da página | Descartado: útil, mas de uso ocasional; menos ganho no dia a dia que a barra. |
| Mover a aba para uma janela nova | Descartado de novo: mudar uma página viva de janela mexe no `TabManager` (no limite de linhas) e nas sessões; grande demais para um PR. |

O que mudou da decisão do FEAT-020 (§10, item 3): o motivo era o peso em toda janela. Desligada por padrão, a barra não existe nem na memória; ligada, são algumas dezenas de botões na UI que já está aberta, sem processo, sem imagem e sem nada periódico.

Como verificar: ligar com Ctrl+Shift+B, favoritar um site com Ctrl+D: ele aparece na barra na hora; um clique abre na aba, o clique do meio abre em nova aba.

## 2. Objetivo e fora de escopo

**Objetivo:** uma faixa fina abaixo da barra de endereço com os itens da raiz dos favoritos: favorito abre num clique, pasta abre um menu com o que tem dentro (subpastas viram submenus), e "Todos os favoritos" no fim mostra a árvore inteira, o que cobre o que não coube na largura.

**Fora de escopo (pode vir depois):**
- Arrastar para reordenar ou soltar um link na barra. A ordem é a da página de favoritos.
- Ícones dos sites: o FEAT-020 deixou de fora para não baixar nem guardar imagens.
- Uma pasta própria "Barra de favoritos": a barra mostra a raiz, onde o Ctrl+D já grava.
- "Abrir todos" de uma pasta.
- Mostrar a barra só na nova guia.

## 3. Histórias de usuário

- Como **quem abre os mesmos sites todo dia**, quero **um botão para cada um logo abaixo da barra de endereço** para **chegar neles num clique**.
- Como **quem trouxe os favoritos de outro navegador**, quero **abrir a pasta importada por um menu** para **não precisar da página de favoritos**.
- Como **quem quer a janela mais limpa e leve**, quero **que a barra continue desligada se eu não pedir**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | A barra desligada (padrão) | A janela abre | Nenhuma faixa nova; a página começa na mesma altura de antes | unitário · E2E |
| CA-02 | A barra desligada | Ctrl+Shift+B ou a opção em Configurações › Aparência | A barra aparece em todas as janelas, a página desce 32 px, e a escolha fica gravada | unitário · E2E |
| CA-03 | A barra ligada | A pessoa favorita a página com Ctrl+D ou apaga, renomeia, move um favorito | A barra mostra a mudança sem reabrir a janela | E2E |
| CA-04 | Um favorito na barra | Clique; clique do meio ou Ctrl+clique; botão direito | Abre na aba ativa; abre em nova aba de fundo; mostra o menu do link (FEAT-141) | E2E · unitário |
| CA-05 | Uma pasta na barra ou o botão "Todos os favoritos" | Clique | Menu nativo com os itens da pasta na ordem da página, subpastas como submenus, pasta vazia com "(vazia)"; escolher um item abre na aba ativa | unitário |
| CA-06 | Muitos favoritos ou uma árvore funda | O menu é montado | No máximo 500 itens e 8 níveis; o resto fica na página de favoritos | unitário |
| CA-07 | A barra ligada sem nenhum favorito na raiz | — | A barra mostra a dica "Favorite com Ctrl+D para ver aqui" | E2E |
| CA-08 | Modo tela compartilhada (FEAT-061) ligado | — | A barra fica com a mesma altura, sem os nomes dos favoritos | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A pessoa liga a barra (Ctrl+Shift+B ou Configurações › Aparência › "Barra de favoritos").
2. Abaixo da barra de endereço aparece uma faixa de 32 px com os itens da raiz dos favoritos, na ordem da página de favoritos, cada um com o título cortado em 160 px.
3. Clique num favorito abre o endereço na aba ativa; clique do meio, Ctrl+clique ou Ctrl+Enter abrem numa aba nova de fundo; botão direito (ou tecla de menu) mostra o menu do link.
4. Clique numa pasta (ou Enter/Espaço com o foco nela) abre um menu nativo logo abaixo do botão.
5. "Todos os favoritos" (ícone à direita) abre o mesmo menu para a raiz inteira: o que não coube na largura está ali.
6. Ctrl+Shift+B de novo, ou a opção em Configurações, esconde a barra em todas as janelas.

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log (sem dados sensíveis) |
|---|---|---|
| Os favoritos não abriram (banco com defeito) | Barra com a dica de favoritar | O erro que o repositório já registra |
| Limite de abas ao abrir em nova aba | O aviso de sempre dos comandos | — |
| A pasta foi apagada em outra janela antes do clique | Nenhum menu | — |

**Acessibilidade:** a barra é um `<nav aria-label="Barra de favoritos">` com botões na ordem de Tab depois da barra de endereço; pastas têm `aria-haspopup="menu"`; o título inteiro fica no `title` e no nome acessível; anel de foco igual ao resto (FEAT-101).

**Textos:** `t.bookmarksBar` (`label`, `empty`, `allBookmarks`, `folder`), `t.settings.appearance.bookmarksBar`/`bookmarksBarHint`, item da lista de atalhos.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `domain/bookmarks/bookmarks-bar.ts`; `preferences.ts` (`bookmarksBar`, v29) | Itens da barra a partir da árvore; menu de uma pasta com limites; rótulos |
| `application` | `settings-commands.ts` (`setBookmarksBar`), `browser-commands.ts` (`toggle-bookmarks-bar`) | Gravar a escolha e refazer o layout das janelas |
| `infrastructure` | `electron/bookmarks-menu.ts`; `electron/page-bounds.ts`, `tab-surface.ts` (`relayout`); `storage/sqlite-bookmark-repository.ts` (`revision`) | Menu nativo; página desce com a barra; número que muda a cada gravação |
| `composition` | `composition/bookmarks-bar.ts` | Handlers IPC e o atalho |
| `main/ipc` + `contracts` | `contracts/bookmarks.ts`, `layout.ts`, `channels.ts`, `schemas.ts`, `settings.ts`, `browser-state.ts` | Canais, altura da barra, `bookmarksRevision` no estado |
| `ui` | `features/bookmarks-bar/BookmarksBar.tsx`; `BrowserChrome.tsx`; `App.tsx` (altura); configurações | A faixa e os cliques |

### 6.2 Contratos IPC

| Canal | Entrada (esquema) | Saída | Erros possíveis |
|---|---|---|---|
| `bookmarks:bar` | nada | `BookmarksBarItem[]` (até 100) | — |
| `bookmarks:show-folder-menu` | `{ id: number \| null, x, y }` (inteiros, `x`/`y` de 0 a 100 000) | nada | `INVALID_INPUT` |
| `settings:set-bookmarks-bar` | `boolean` | nada | falha ao gravar |

O estado da janela ganha `bookmarksRevision: number`, que muda a cada gravação nos favoritos; a barra só pede `bookmarks:bar` de novo quando ele muda.

### 6.3 Dados persistidos

Só a preferência `bookmarksBar` (padrão `false`, preferências v29). Nada novo no banco de favoritos. Nas janelas privada e Tor a barra aparece igual (os favoritos já eram lidos lá pela página de favoritos); abrir um favorito lá segue pela sessão da janela.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Sem ícones de sites. |
| Grava algo em disco? Como se comporta no modo privado? | Só a preferência. A janela privada mostra os favoritos, como a página de favoritos já mostrava, e não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Só à UI da janela, pelos canais validados (remetente confiável; esquema de entrada). Nada exposto às páginas. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Desligada (padrão): zero, a UI não monta o componente e o principal só lê um booleano ao posicionar a página. Ligada: uma lista lida do SQLite ao abrir e a cada mudança nos favoritos; menus montados no clique e descartados. Medido com `npm run benchmark` antes e depois, com a barra desligada (cenário padrão). |
| Algum dado pode ir para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02 | Página na altura certa com e sem barra; preferência padrão e leitura | `src/main/infrastructure/electron/page-bounds.test.ts`, `src/main/domain/preferences.test.ts` |
| CA-02 | Atalho Ctrl+Shift+B vira o comando | `src/main/domain/shortcuts.test.ts` |
| CA-05, CA-06 | Itens da barra, menu da pasta, limites, pasta vazia, rótulos | `src/main/domain/bookmarks/bookmarks-bar.test.ts`, `src/main/infrastructure/electron/bookmarks-menu.test.ts` |
| CA-08 | Barra sem nomes com a tela compartilhada | `src/ui/features/bookmarks-bar/bookmarks-bar.test.ts` |
| CA-02, CA-03, CA-04, CA-07 | Ligar pelo atalho, Ctrl+D aparece, clique abre, clique do meio abre aba nova, página desce 32 px | `tests/e2e/bookmarks-bar.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: itens e menu da barra; preferência
- [x] `infrastructure`: menu nativo; layout da página; número de revisão
- [x] `ui`: barra, configurações, atalho na lista
- [x] Testes dos critérios de aceite
- [x] Documentação atualizada (requisitos, TODO, FEAT-020)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ligada ou desligada por padrão | Ligada · Desligada | Desligada: ocupa 32 px de toda janela e o Glove abre o mínimo; quem quer liga em um atalho |
| 2 | O que a barra mostra | A raiz · uma pasta própria | A raiz: o Ctrl+D já grava lá, então o que a pessoa favorita aparece sem passo a mais |
| 3 | Como a barra sabe que os favoritos mudaram | Lista no estado · número de revisão | Número no estado: o estado vai à UI muitas vezes; a lista só é lida quando o número muda |
| 4 | O que não cabe na largura | Medir e esconder · menu com tudo | Botão "Todos os favoritos" com a árvore inteira: sem medir nada ao redimensionar |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-14 | Criação e implementação |
