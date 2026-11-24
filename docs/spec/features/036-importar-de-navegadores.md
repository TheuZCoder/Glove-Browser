# FEAT-036 — Importar favoritos de outros navegadores

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/036-importar-de-navegadores` |
| **Requisitos** | RF-DAT-06 |
| **Pilar principal** | Dados do usuário |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0012 (`node:sqlite`) |
| **Autor / data** | Glove · 2026-11-23 |

## 1. Problema

Para trazer os favoritos, o usuário tinha de exportar um HTML no outro navegador e importar no Glove (FEAT-020).

## 2. Objetivo e fora de escopo

**Objetivo:** em Favoritos → "Importar de outro navegador", o Glove mostra os navegadores instalados que têm favoritos (Google Chrome, Microsoft Edge, Brave, Chromium, Firefox). Um clique importa os favoritos do perfil padrão para a pasta "Importados do <navegador>", com as pastas de origem (barra, outros, celular, menu).

- Só leitura: o Glove nunca escreve nos arquivos do outro navegador.
- O Firefox é lido numa cópia temporária do `places.sqlite` (com o `-wal`), porque o Firefox aberto trava o original. A cópia é apagada na hora.
- Só endereços `http` e `https` entram, como no HTML, e com o mesmo limite de 20.000 itens.

**Fora de escopo:**
- Perfis que não são o padrão (Chrome "Profile 2", outros perfis do Firefox).
- Senhas, histórico e cookies: não são lidos.
- macOS (D-03). Safari e Opera.

## 3. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Chrome e Firefox instalados com favoritos | o usuário clica em "Importar de outro navegador" | aparecem só esses dois | unitário e E2E |
| CA-02 | o Chrome | o usuário escolhe | os favoritos entram em "Importados do Google Chrome", com as pastas | unitário e E2E |
| CA-03 | o Firefox aberto (banco travado) | o usuário escolhe | os favoritos entram, lidos da cópia | unitário e E2E |
| CA-04 | nenhum navegador com favoritos | o usuário clica | "Nenhum outro navegador com favoritos foi encontrado neste computador." | revisão |
| CA-05 | arquivo estragado ou grande demais | o usuário escolhe | erro claro, e nada muda | unitário |
| CA-06 | `javascript:`, `place:` e outros endereços | a importação roda | são descartados | unitário |

## 4. Design técnico

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| `contracts` | `bookmarks.ts`, `channels.ts`, `schemas.ts` | `BOOKMARK_SOURCES`, `bookmarks:sources`, `bookmarks:import-from` |
| `domain` | `bookmarks/browser-import.ts` | Caminhos por sistema, JSON do Chromium, `profiles.ini` e árvore do Firefox |
| `infrastructure` | `bookmarks/browser-bookmarks.ts` | Achar os arquivos, ler, copiar o banco do Firefox |
| `ui` | `bookmarks/BookmarksPage.tsx` | Botão e escolha do navegador |

Nos testes, `--glove-test-home=<pasta>` (só fora do app instalado) troca a pasta do usuário.

## 5. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? | Os favoritos importados, como no HTML. A cópia temporária do Firefox é apagada logo depois da leitura. |
| Expõe algo novo à página web ou à UI via IPC? | Dois canais para a UI, com remetente conferido. A entrada é um dos cinco nomes fixos, e nenhum caminho vem da UI. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Só na hora de importar. O `places.sqlite` é copiado e lido uma vez. |
| Algum dado pode ir para log? | Não. |

## 6. Homologação

- [ ] Importar de Chrome, Edge, Brave e Firefox reais, no Windows e no Linux
- [ ] Firefox aberto durante a importação
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-23 | Criação |
