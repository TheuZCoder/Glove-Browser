# FEAT-120 — Guardar as abas da janela numa lista

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/120-guardar-abas` |
| **Requisitos** | RF-RES-20 (novo), RF-RES-01, RF-NAV-17 |
| **Pilar principal** | Leveza |
| **Fase do TODO** | Fase 20 (item 3 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | ADR-0019 (o que pode ou não cobrir a página) |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

Quem junta 40 abas "para ler depois" paga por elas em memória e em atenção. Suspender (FEAT-033/118) tira a memória, mas as abas continuam na barra; fechar perde o lugar. Falta um jeito de tirar todas da janela de uma vez e trazer de volta depois, uma a uma ou todas.

## 2. Objetivo e fora de escopo

**Objetivo:** Ctrl+Shift+G (ou "Guardar as abas desta janela" no menu da aba) guarda as abas da janela num grupo, fecha todas e mostra a página "Abas guardadas". Nela, cada grupo tem "Abrir todas" e "Apagar o grupo", e cada aba abre ou sai da lista sozinha. Abrir tira da lista e põe a aba esperando na barra, com o título guardado, sem carregar até o usuário ir para ela (FEAT-102).

**Fora de escopo (etapa 2, PR à parte):**
- Arquivar sozinho as abas paradas há mais de N dias (desligado por padrão): feito no [FEAT-135](135-arquivar-abas-paradas.md).
- Dar nome aos grupos e reordenar.

## 4. Critérios de aceite

- **CA-01** — Ctrl+Shift+G guarda as abas da janela num grupo novo, fecha todas e abre a página da lista. Fica uma nova guia: a janela não fecha.
- **CA-02** — Abas fixadas e a nova guia ficam; endereço que não é `http(s)` (páginas internas, `file:`), do cofre (FEAT-105) ou maior que 4096 caracteres fecha sem virar linha.
- **CA-03** — Abrir uma aba da lista a tira de lá e a põe ao lado da ativa, esperando, com o título guardado. "Abrir todas" faz o mesmo com o grupo, na ordem da lista. No limite de abas, a que não coube volta para a lista.
- **CA-04** — "Apagar" tira a aba ou o grupo da lista. A lista vazia diz "Nenhuma aba guardada."
- **CA-05** — A janela privada não guarda: Ctrl+Shift+G nela abre a lista avisando que ela não guarda, e as abas ficam. O menu da aba na privada mostra os itens desligados.
- **CA-06** — Se gravar falhar, nenhuma aba fecha.

## 6. Design técnico

- `domain/saved-tabs/saved-tabs.ts`: `tabsToSave(abas, isVault)` decide o que fecha e o que vira linha (título cortado em 300, ícone acima de 16 KB fica de fora).
- `infrastructure/storage/sqlite-saved-tabs-repository.ts`: `saved-tabs.sqlite` (tabelas `saved_groups` e `saved_tabs`, com `ON DELETE CASCADE`), em `node:sqlite` como histórico e favoritos (D-08). `take` lê e apaga numa transação.
- `composition/saved-tabs.ts`: canais `saved-tabs:save-window`, `saved-tabs:list`, `saved-tabs:open`, `saved-tabs:remove`; o `tabs:show-menu` passou para cá e ganha os dois itens da janela. Evento `browser:open-saved-tabs` abre a página.
- `TabManager.openInBackground(endereço, título?)`: a aba esperando mostra o título guardado em vez do nome do site.
- UI: `SavedTabsPage` lê com `usePolledRead` ao abrir, depois de cada ação, a cada 30 s e a cada Ctrl+Shift+G com a página aberta.

## 7. Privacidade, segurança e recursos

- **Privacidade:** o arquivo fica no perfil, junto do histórico; a janela privada não grava nada. Os ids que a UI manda passam por esquema (até 5000).
- **Memória/CPU:** zero em repouso; o arquivo só abre no primeiro uso e a lista só é lida com a página aberta. Cada aba guardada é uma aba a menos (FEAT-102 mostra que uma aba de fundo carregada custa dezenas de MB).

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | O que guarda, o que só fecha, cortes | `domain/saved-tabs/saved-tabs.test.ts` |
| Unitário | Gravar, listar, tirar, apagar, banco fechado | `infrastructure/storage/sqlite-saved-tabs-repository.test.ts` |
| Unitário | Título guardado na aba esperando | `application/tab-manager.background.test.ts` |
| Unitário | Atalho e comando | `domain/shortcuts.test.ts`, `application/browser-commands.test.ts` |
| E2E | CA-01 a CA-05 | `tests/e2e/saved-tabs.spec.ts` |
