# FEAT-019 — Histórico local pesquisável

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/019-historico` |
| **Requisitos** | RF-DAT-01 |
| **Pilar principal** | Usabilidade, sem abrir mão da privacidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | ADR-0012 (D-08) |
| **Autor / data** | Glove · 2026-11-21 |

## 1. Problema

O Glove não lembra por onde o usuário passou. Achar de novo uma página de ontem depende de lembrar o endereço. RF-DAT-01 pede histórico local, pesquisável por título e endereço, com exclusão por item e nunca gravado no modo privado.

## 2. Objetivo e fora de escopo

**Objetivo:** gravar as páginas visitadas nas janelas normais num arquivo local e oferecer uma página de histórico com busca, abertura, remoção de item e "apagar tudo".

**Fora de escopo:**
- Sugestões na barra de endereço a partir do histórico (RF-DAT-04, próxima feature; vai usar o mesmo repositório).
- Limpar por período ou por site (RF-PRV-07).
- Sincronizar entre computadores (o Glove não tem conta nem servidor).
- Guardar cada visita separadamente: a mesma URL vira uma entrada só, com a data da última visita.

## 3. Histórias de usuário

- Como **usuário**, quero **achar uma página que visitei** digitando parte do título ou do endereço.
- Como **usuário preocupado com privacidade**, quero **apagar o que não quero lembrar** e ter certeza de que **a janela privada não deixa rastro**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | páginas visitadas numa janela normal | Ctrl+H ou o botão Histórico | a página de histórico lista as visitas, da mais recente para a mais antiga, agrupadas por dia ("Hoje", "Ontem", data) | unitário e E2E |
| CA-02 | o histórico aberto | o usuário digita palavras | só aparecem entradas cujo título ou endereço tem todas as palavras; `%` e `_` valem como letras | unitário e E2E |
| CA-03 | uma entrada | clique | a página abre na aba ativa e o histórico fecha | E2E |
| CA-04 | uma entrada | o botão de remover | só ela some; "Apagar todo o histórico" pede confirmação na própria página e apaga tudo | unitário e E2E |
| CA-05 | entradas com mais de 90 dias | o Glove abre | elas são apagadas | unitário |
| CA-06 | o arquivo do histórico não abre | o Glove abre | o erro vai para o log e o navegador funciona, sem histórico | unitário |
| CA-07 | uma janela privada | o usuário navega | nada é gravado; a página de histórico dela avisa isso | unitário e E2E |
| CA-08 | endereço com usuário e senha (`https://eu:senha@site`), página de erro, nova guia ou esquema fora da web | navegação | usuário e senha nunca são gravados; o resto não entra | unitário |
| CA-09 | a IPC | busca com mais de 200 caracteres, `before` negativo ou campo a mais | o pedido é rejeitado | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Cada `did-navigate` e `did-navigate-in-page` de uma aba normal grava a URL com a hora. O título chega depois, em `page-title-updated`, e atualiza a mesma URL. Na hora da navegação o título da aba ainda é o da página anterior, por isso ele não vai junto com a visita.
2. Ctrl+H (lido no principal, como os outros atalhos) ou o botão com o relógio na barra abrem a página de histórico. Ela cobre a área da página, como a de configurações (BUG-001), e fecha com Esc ou com o X.
3. A busca vai ao principal 150 ms depois da última tecla; cada resposta traz até 100 entradas e "Mostrar mais" busca as anteriores à última mostrada.
4. Abrir a página de histórico numa janela privada mostra o histórico das janelas normais, com o aviso de que a janela privada não grava. Abrir uma entrada ali abre na janela privada.

**Acessibilidade:** a página é um `main` com título; cada dia é uma região com nome; a busca tem rótulo; o botão de remover diz qual página remove. A confirmação de "apagar tudo" é um grupo de botões na página, sem diálogo do navegador.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `history.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | tipos, canais `history:*`, evento `browser:open-history` |
| `domain` | `history.ts`, `shortcuts.ts` | o que entra no histórico (`historyUrl`, `historyTitle`), retenção, Ctrl+H |
| `application` | `ports.ts`, `tab-manager.ts`, `browser-commands.ts` | porta `HistoryRepository`; o gerenciador de abas grava se recebeu a porta |
| `infrastructure` | `storage/sqlite-history-repository.ts` | arquivo `history.sqlite` com `node:sqlite` (ADR-0012) |
| composição | `main/index.ts` | só as janelas normais recebem o histórico |
| `ui` | `history/HistoryPage.tsx`, `history/history-days.ts` | página, busca, agrupamento por dia |

**Tabela `pages`:** `id`, `url` (única), `title`, `last_visit` (índice), `visit_count`. `user_version = 1`. WAL com `synchronous = NORMAL`, e `secure_delete` ligado para que o que foi apagado seja sobrescrito no arquivo. "Apagar tudo" ainda faz `wal_checkpoint(TRUNCATE)` e `VACUUM`. A contagem de visitas fica guardada para as sugestões (RF-DAT-04).

| Canal | Entrada | Saída |
|---|---|---|
| `history:search` | `{ query: texto ≤ 200, before: inteiro ≥ 0 ou null }` (objeto estrito) | `Result<{ entries, hasMore }>` |
| `history:remove` | id inteiro ≥ 1 | `Result<void>` |
| `history:clear` | nada | `Result<void>` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Sim, `history.sqlite` no perfil, só das janelas normais. A janela privada nunca recebe a porta de gravação. Usuário e senha da URL nunca são gravados. Após 90 dias a entrada é apagada. |
| Expõe algo novo via IPC? | Três canais, com esquema estrito e só para a UI do navegador. Nenhuma página web os alcança. |
| Permissão sensível? | Não. |
| Memória/CPU | Uma linha por navegação, síncrona e curta, sem `fsync` a cada gravação (WAL com `synchronous = NORMAL`). Cache do SQLite limitado a 512 KiB. Busca com `LIKE` limitada a 100 linhas e 8 palavras, só quando a página de histórico está aberta, 150 ms depois da última tecla. Nada fica rodando em segundo plano. |
| Log | Só falhas de abrir, gravar ou buscar, sem endereços. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-08 | regras do que entra | `src/main/domain/history.test.ts` |
| CA-01, CA-02, CA-04 a CA-06 | repositório com arquivo temporário | `src/main/infrastructure/storage/sqlite-history-repository.test.ts` |
| CA-01, CA-07, CA-08 | gravação nas abas | `src/main/application/tab-manager.test.ts` |
| CA-01 | Ctrl+H | `src/main/domain/shortcuts.test.ts` |
| CA-01 | agrupamento por dia | `src/ui/features/history/history-days.test.ts` |
| CA-09 | esquema | `src/main/ipc/router.test.ts` |
| CA-01 a CA-04, CA-07 | E2E | `tests/e2e/history.spec.ts` |

## 9. Tarefas

- [x] Repositório SQLite e regras do que entra
- [x] Gravação nas abas normais
- [x] Canais, atalho e página de histórico
- [x] ADR-0012 e D-08
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Armazenamento (D-08) | `node:sqlite` embutido (Matheus, 2026-11-21), ver ADR-0012 |
| 2 | Quanto tempo guardar | 90 dias, como o Chrome. Pode virar configuração depois, se pedirem |
| 3 | Janela privada vê o histórico normal? | Sim, como no Firefox; ela só não grava |
| 4 | Busca sem acento (`caes` achar "Cães") | Ainda não: o `LIKE` do SQLite só ignora maiúsculas em ASCII. Fica para as sugestões (RF-DAT-04), se fizer falta |

## 11. Homologação

- [ ] Windows e macOS: o arquivo `history.sqlite` é criado no perfil e continua lá depois de reiniciar
- [ ] Navegar bastante por um dia e conferir que a página de histórico abre rápido
- [ ] Apagar tudo e conferir que o tamanho do arquivo cai

## Histórico

- 2026-11-21: criada e implementada.
