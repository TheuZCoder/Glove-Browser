# FEAT-020 — Favoritos com pastas e importar/exportar HTML

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/020-favoritos` |
| **Requisitos** | RF-DAT-02 |
| **Pilar principal** | Usabilidade, com o mínimo de RAM e CPU |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | ADR-0012 |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Não há como guardar uma página para voltar depois. Quem vem de outro navegador também não consegue trazer os favoritos que já tem. RF-DAT-02 pede adicionar com Ctrl+D, editar, organizar em pastas e importar/exportar no formato HTML que todos os navegadores entendem.

## 2. Objetivo e fora de escopo

**Objetivo:** favoritar a página atual (estrela ou Ctrl+D), organizar em pastas numa página de favoritos (Ctrl+Shift+O) e importar/exportar o arquivo HTML padrão.

**Fora de escopo:**
- Barra de favoritos fixa abaixo da barra de endereço. Ocuparia altura e memória em toda janela; pode vir depois, se pedirem. (Veio no [FEAT-162](162-barra-de-favoritos.md), desligada por padrão.)
- Arrastar para reordenar dentro da pasta. Mover para outra pasta leva o item para o fim dela.
- Ícones dos sites (favicons): exigiriam baixar ou guardar imagens.
- Sugestões na barra de endereço a partir dos favoritos (RF-DAT-04).

## 3. Histórias de usuário

- Como **usuário**, quero **favoritar a página com um clique ou Ctrl+D** e ver na estrela se ela já está nos favoritos.
- Como **usuário que troca de navegador**, quero **importar meus favoritos** e **exportar os do Glove** quando quiser.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página aberta | a estrela da barra ou Ctrl+D | ela entra na raiz dos favoritos e a estrela fica cheia | unitário e E2E |
| CA-02 | uma página favorita | a estrela ou Ctrl+D de novo | ela sai de todas as pastas e a estrela fica vazia | unitário e E2E |
| CA-03 | a página de favoritos | "Nova pasta" e "Mover para…" | a pasta é criada na pasta atual; o item vai para o fim da pasta escolhida; uma pasta nunca vai para dentro dela mesma | unitário e E2E |
| CA-04 | um item | renomear, abrir ou apagar | o nome muda; o favorito abre na aba ativa; apagar uma pasta pede confirmação e leva tudo o que há nela | unitário e E2E |
| CA-05 | um arquivo HTML de outro navegador | "Importar HTML" | as pastas e os favoritos entram numa pasta "Importados" na raiz; endereços que não são HTTP(S) (`javascript:`, `file:`) são descartados | unitário e E2E |
| CA-06 | favoritos guardados | "Exportar HTML" | o arquivo escolhido recebe o HTML padrão, com o texto escapado, e importa de volta igual | unitário e E2E |
| CA-07 | arquivo com mais de 20 mil itens ou mais de 10 MB | importar | nada é importado e a UI mostra o motivo | unitário |
| CA-08 | o arquivo de favoritos não abre | o Glove abre | o erro vai para o log e o navegador funciona sem favoritos | unitário |
| CA-09 | a IPC | id 0, título maior que 300, campo a mais | o pedido é rejeitado | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A estrela fica no fim da barra de endereço, só quando a aba mostra uma página (nem nova guia, nem página de erro). Ctrl+D faz o mesmo, lido no principal como os outros atalhos.
2. O botão de favoritos da barra, ou Ctrl+Shift+O, abre a página de favoritos. Ela cobre a área da página, como o histórico, e fecha com Esc ou com o X.
3. A página mostra uma pasta por vez, com o caminho no topo ("Favoritos / Leitura"). Cada item tem "Mover para…", renomear e apagar. Clicar numa pasta entra nela; clicar num favorito abre a página e fecha a lista.
4. "Importar HTML" e "Exportar HTML" abrem o seletor de arquivos do sistema. O arquivo importado só é lido como texto; nada nele é executado ou aberto.
5. A janela privada também pode favoritar: é sempre um pedido explícito do usuário, como no Firefox.

**Acessibilidade:** a estrela é um botão com `aria-pressed`; cada ação diz em qual item age ("Renomear Gatos pretos"); o caminho é uma navegação com a pasta atual marcada. A confirmação de apagar pasta é um grupo de botões na página, sem diálogo do navegador.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `bookmarks.ts`, `browser-state.ts` (`isBookmarked`), `channels.ts`, `schemas.ts`, `glove-api.ts` | tipos, canais `bookmarks:*`, evento `browser:open-bookmarks` |
| `domain` | `bookmarks/netscape-html.ts`, `shortcuts.ts` | ler e gerar o HTML padrão, só URLs HTTP(S); Ctrl+D e Ctrl+Shift+O |
| `application` | `ports.ts`, `toggle-bookmark.ts`, `tab-manager.ts` | porta `BookmarkRepository`, estrela, `activePage()` |
| `infrastructure` | `storage/sqlite-bookmark-repository.ts`, `electron/bookmark-files.ts` | `bookmarks.sqlite`; seletores de arquivo e leitura/gravação |
| `ui` | `bookmarks/BookmarksPage.tsx`, `bookmarks/bookmark-tree.ts`, `toolbar/AddressBar.tsx` | página, caminho, escolhas de pasta, estrela |

**Tabela `nodes`:** `id`, `parent_id` (nulo = raiz; `ON DELETE CASCADE`), `kind`, `title`, `url`, `position`, `created_at`, com índice em `(parent_id, position)`. `user_version = 1`.

| Canal | Entrada | Saída |
|---|---|---|
| `bookmarks:list` | nada | `Result<BookmarkNode[]>` |
| `bookmarks:toggle` | nada (página da aba ativa) | `Result<void>` |
| `bookmarks:create-folder` | `{ parentId: inteiro ≥ 1 ou null, title ≤ 300 }` | `Result<void>` |
| `bookmarks:rename` | `{ id, title ≤ 300 }` | `Result<void>` |
| `bookmarks:move` | `{ id, parentId: inteiro ≥ 1 ou null }` | `Result<void>` |
| `bookmarks:remove` | id | `Result<void>` |
| `bookmarks:import` | nada | `Result<{ imported: número ou null }>` |
| `bookmarks:export` | nada | `Result<{ exported }>` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. Sem favicons, de propósito. |
| Grava em disco? Modo privado? | Sim, `bookmarks.sqlite` no perfil, só quando o usuário favorita, edita ou importa. A janela privada não grava nada sozinha. |
| Expõe algo novo via IPC? | Oito canais, com esquema estrito e só para a UI do navegador. O caminho do arquivo nunca vem da UI: só do seletor do sistema. |
| Permissão sensível? | Não. |
| Memória/CPU | Em memória fica só um mapa das URLs favoritadas, para a estrela responder sem ir ao disco. A árvore é lida do arquivo só quando a página de favoritos abre, e sai da memória da UI quando ela fecha. Cache do SQLite de 256 KiB. Nada roda em segundo plano. Importar lê o arquivo uma vez, com teto de 10 MB e 20 mil itens, numa transação. |
| Log | Só falhas de abrir, ler ou gravar, sem endereços. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-05 a CA-07 | ler e gerar o HTML | `src/main/domain/bookmarks/netscape-html.test.ts` |
| CA-01 a CA-05, CA-08 | repositório com arquivo temporário | `src/main/infrastructure/storage/sqlite-bookmark-repository.test.ts` |
| CA-01, CA-02 | estrela | `src/main/application/toggle-bookmark.test.ts`, `tab-manager.test.ts` |
| CA-03 | caminho e pastas de destino | `src/ui/features/bookmarks/bookmark-tree.test.ts` |
| CA-09 | esquema | `src/main/ipc/router.test.ts` |
| CA-01 a CA-06 | E2E | `tests/e2e/bookmarks.spec.ts` |

## 9. Tarefas

- [x] Formato HTML, repositório e estrela
- [x] Canais, atalhos e página de favoritos
- [x] Importar e exportar pelo seletor do sistema
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Arquivo próprio ou o mesmo do histórico | Próprio (`bookmarks.sqlite`): apagar o histórico nunca toca nos favoritos |
| 2 | Onde entra o que é importado | Numa pasta "Importados" na raiz, para não misturar com o que já existe |
| 3 | Barra de favoritos | Fora por enquanto, para não pesar em toda janela. Revisto no FEAT-162: entra desligada por padrão, sem custo quando desligada |

## 11. Homologação

- [ ] Importar um arquivo exportado pelo Chrome e outro pelo Firefox
- [ ] Exportar e importar no Chrome
- [ ] Windows e macOS: os seletores de arquivo abrem por cima da janela certa

## Histórico

- 2026-11-22: criada e implementada.
