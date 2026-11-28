# FEAT-066 — Teste E2E de página hostil

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/066-pagina-hostil` |
| **Requisitos** | RNF-SEG-01, RNF-SEG-02, RNF-SEG-05, RNF-SEG-09 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 11 |
| **ADRs relacionados** | ADR-0013 |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

A RNF-SEG-01 pede um "teste automatizado que inspeciona `webPreferences` de toda `WebContentsView` criada". Até aqui, só a função pura `tabWebPreferences` tinha teste. Um `WebContents` criado por outro caminho (pop-up, janela privada, um código novo que esqueça a função) não seria visto por nenhum teste. O ADR-0013 já registrava esse risco nas consequências.

## 2. Objetivo e fora de escopo

- **Objetivo:** com o Glove rodando, conferir as opções de segurança de todo `WebContents` vivo e tentar, do mundo da página, as saídas mais comuns de uma aba.
- **Fora de escopo:** explorar falhas do próprio Chromium; permissões pedidas por iframe (já cobertas em `permissions.spec.ts`).

## 3. Histórias de usuário

- Como usuário, quero que um site malicioso não saia da aba, mesmo que o Glove ganhe janelas e abas novas no futuro.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Duas janelas (normal e privada), uma aba, um pop-up de `target=_blank` | Lê `getLastWebPreferences()` de todo `WebContents` | Todos com `sandbox`, `contextIsolation`, sem Node (também em subquadros), `webSecurity`, sem conteúdo inseguro, sem `<webview>` e sem recursos experimentais | E2E |
| CA-02 | Uma página da web | O script dela procura `require`, `process`, `module`, `Buffer`, `global`, `glove`, `ipcRenderer`, `electron` | Nenhum existe | E2E |
| CA-03 | Uma página da web | Tenta `fetch` de `glove://ui/` e `file://`, cria `<webview>` e navega para `glove://ui/` e `file://` | Leituras recusadas, `<webview>` sem API, aba continua no mesmo endereço e nenhum `WebContents` novo abre a UI ou um arquivo | E2E |

## 5. Comportamento e interface

Nada muda para o usuário. É só teste.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| testes | `tests/e2e/hostile-page.spec.ts` | Os três critérios |

`getLastWebPreferences()` não devolve o `preload`, então "só a UI tem `window.glove`" é conferido pelo CA-02, do lado da página.

## 7. Privacidade, segurança e recursos

Sem efeito no app: nenhuma linha do navegador muda. Conferido que o CA-01 falha se `sandbox` virar `false` em `tabWebPreferences`.

## 8. Plano de testes

`xvfb-run -a npx playwright test tests/e2e/hostile-page.spec.ts` (3 testes, cerca de 5 s; rodado 3 vezes seguidas sem falha).

## 9. Tarefas

- [x] Spec
- [x] E2E com os três critérios
- [x] RNF-SEG-01 e ADR-0013 apontam para o teste

## 10. Decisões e perguntas em aberto

Nenhuma.

## 11. Homologação

- [ ] E2E passa no Windows

## Histórico

- 2026-11-27: criada (Fase 11, item 3).
