# FEAT-070 — Scripts das abas revisados e canal cosmético conferido

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/070-scripts-das-abas-revisados` |
| **Requisitos** | RNF-SEG-02, RNF-SEG-03, RNF-SEG-08 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 11 |
| **ADRs relacionados** | ADR-0013 |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

- A RNF-SEG-02 e o ADR-0013 diziam que as abas só recebem o preload do bloqueador cosmético. Desde a Fase 8 e o BUG-004, elas recebem três scripts no mundo isolado: o cosmético (`src/preload/blocker`), o escudo de formulário e o detector de fingerprinting (`src/preload/page`).
- O canal `glove-cosmetic:*` aceitava qualquer texto como endereço da página. Os canais do escudo e do fingerprinting já conferiam forma e tamanho.
- A RNF-SEG-08 pede arquivos com permissões restritas, e os arquivos do Glove são gravados com `0644`.

## 2. Objetivo e fora de escopo

- **Objetivo:** documentação igual ao código; o canal cosmético só aceita endereço `http(s)` de até 8 KB; medir as permissões do perfil antes de mudar algo.
- **Fora de escopo:** mudar como os scripts funcionam.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O canal cosmético | Chega endereço que não é texto, não é `http(s)` ou passa de 8 KB | Ignorado (`null`), sem consultar o motor | unitário (`pageUrlOf`) |
| CA-02 | Perfil novo no Linux | O Glove abre e grava histórico, favoritos e preferências | A pasta do perfil tem `0700` | manual (medido) |

## 6. Design técnico

- `pageUrlOf` em `src/main/infrastructure/blocker/cosmetic-filters.ts`, usada pelos dois canais.
- Texto novo na RNF-SEG-02, na RNF-SEG-08 e no item 20 do ADR-0013.

**Medida do CA-02 (2026-11-27, contêiner Linux, umask 022):** `~/.config/glove-browser` nasce com `0700`, criada pelo Chromium. Os arquivos do Chromium ficam com `0600`, e os do Glove (`history.sqlite`, `bookmarks.sqlite`, `trackers.sqlite`, `permission-diary.sqlite`) com `0644`. Outro usuário não entra na pasta, então não lê os arquivos. Não vale mudar o modo de cada arquivo: seria mais código para a mesma proteção.

## 7. Privacidade, segurança e recursos

Sem efeito em memória ou CPU. A conferência do endereço custa um `URL.canParse` por documento.

## 9. Tarefas

- [x] Spec
- [x] `pageUrlOf` e testes
- [x] RNF-SEG-02, RNF-SEG-08 e ADR-0013

## Histórico

- 2026-11-27: criada (Fase 11, itens 6 e 8).
