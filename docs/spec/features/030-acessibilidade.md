# FEAT-030 — Auditoria de acessibilidade

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/030-acessibilidade` |
| **Requisitos** | RNF-A11Y-01, RNF-A11Y-02, RNF-A11Y-03 |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

A UI nunca tinha passado por uma auditoria de acessibilidade. Sem ela, um erro de leitor de tela ou de contraste só aparece quando alguém reclama.

## 2. O que a auditoria achou

Rodei o axe-core (regras WCAG 2.1 A e AA) nestas telas: nova guia, página aberta, painel de privacidade, sugestões da barra, configurações, histórico e favoritos. Ele achou:

1. **Controle dentro de controle (WCAG 4.1.2):** o botão de fechar ficava dentro do `role="tab"`, e o leitor de tela lia os dois como um só.
2. **Contraste (WCAG 1.4.3):** o selo "BETA 0.1" tinha contraste abaixo de 4,5:1.

A revisão manual achou mais:

3. **Teclado nas abas (RNF-A11Y-01):** as setas não trocavam de aba, ao contrário do padrão de abas do WAI-ARIA.
4. **Movimento (RNF-A11Y-03):** o ícone de carregando girava mesmo com "reduzir movimento" ligado no sistema.

## 3. Correções

- A aba virou um contêiner com a parte `role="tab"` (ícone e título) e o botão de fechar ao lado. O botão fica só para o mouse (`aria-hidden`, fora do Tab). Pelo teclado e pelo leitor de tela, a aba fecha com Delete (anunciado em `aria-keyshortcuts`) ou Ctrl+W.
- As setas ←/→ trocam de aba e dão a volta nas pontas; Home e End vão para a primeira e a última. A aba escolhida recebe o foco, com contorno visível.
- O selo de versão passou de `#626e87` para `#8d98b0`.
- Com `prefers-reduced-motion: reduce`, animações e transições ficam instantâneas.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | cada tela listada acima | o axe roda com as regras WCAG 2.1 AA | nenhuma violação | E2E |
| CA-02 | três abas e o foco numa delas | setas, Home, End, Delete | troca, foca e fecha como no WAI-ARIA | unitário e E2E |
| CA-03 | o sistema pede menos movimento | algo carrega | o ícone não gira | E2E |

## 5. Fora de escopo

- Teste com leitor de tela real (NVDA, Orca). O axe cobre só as regras automáticas; vale um teste manual antes da 1.0.
- Páginas da web: a acessibilidade delas é do site.

## 6. Definição de pronto

- [x] `tests/e2e/accessibility.spec.ts` com o axe-core (dependência só de desenvolvimento)
- [x] Teste unitário de `keyTarget`
- [x] E2E completo (63)
- [x] Lint, typecheck, Prettier e build limpos
