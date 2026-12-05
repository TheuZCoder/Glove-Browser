# FEAT-084 — Contraste do tema claro: busca da nova guia e cadeado HTTPS

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/084-contraste-tema-claro` |
| **Requisitos** | RNF-A11Y-03, RF-NAV-12 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-11-28 |

## 1. Problema

Duas cores ficaram fixas no valor do tema escuro quando a Aparência ganhou o tema claro (FEAT-065):

- O texto digitado na busca da nova guia é `white`. No tema claro o campo é branco, então o texto e o cursor somem (contraste 1:1). Quem digita não vê o que escreveu.
- O cadeado de "Conexão HTTPS" na barra de endereço é `#84d6ad`. No fundo branco dá 1,7:1, abaixo dos 3:1 que a WCAG pede para ícones (critério 1.4.11).

O axe da auditoria (FEAT-030) não pegou: ele não confere o valor de um `<input>` nem a cor de ícones.

## 2. Objetivo e fora de escopo

**Objetivo:** no tema claro, o texto digitado na nova guia tem contraste AA (≥ 4,5:1) e o cadeado tem ≥ 3:1. O tema escuro fica idêntico.

**Fora de escopo:**
- Janela privada e Tor: são sempre escuras (FEAT-004, FEAT-035), as cores fixas delas estão certas.
- Botões com texto branco sobre fundo de cor fixa (ex.: botão roxo da busca, 5:1): passam nos dois temas.

## 3. Histórias de usuário

- Como **usuário do tema claro**, quero **ver o que digito na busca da nova guia** para **conferir antes de buscar**.
- Como **usuário com baixa visão**, quero **distinguir o cadeado da conexão segura** para **saber que o site usa HTTPS**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Tema claro, nova guia | digito na busca | o texto tem contraste ≥ 4,5:1 com o fundo do campo | E2E |
| CA-02 | Tema claro, site HTTPS | olho a barra de endereço | o cadeado tem contraste ≥ 3:1 com o fundo da barra | E2E |
| CA-03 | Tema escuro | as mesmas telas | as cores são as de antes (branco e `#84d6ad`) e passam nos mesmos limites | E2E |

## 5. Comportamento e interface

Só cor. Texto da busca: `light-dark(#121721, #fff)`, o mesmo tom de texto das outras telas do claro (17,9:1). Cadeado: `light-dark(#18794e, #84d6ad)`, verde escuro com 5,4:1 no branco.

Capturas antes e depois (tema claro): `glove/contraste-tema-claro/` nos arquivos do projeto.

**Acessibilidade:** é o objetivo da mudança. Nenhum texto ou ordem de foco muda.

**Textos:** nenhum.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/app/styles/new-tab.css`, `src/ui/app/styles/toolbar.css` | as duas cores em `light-dark()` |
| testes | `tests/e2e/light-theme-contrast.spec.ts`, `tests/e2e/contrast.ts` | razão de contraste da WCAG lida do CSS calculado, nos dois temas |

O teste emula o `prefers-color-scheme` na UI (as cores seguem só ele) e espera a barra de endereço terminar a transição de cor antes de ler, senão leria um meio-termo.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não |
| Grava algo em disco? | Não |
| Expõe algo novo à página ou via IPC? | Não |
| Permissão sensível? | Não |
| Impacto de memória/CPU | Nenhum: troca o valor de duas propriedades de cor, sem regra, JavaScript ou efeito novo. Benchmark não se aplica. |
| Algo vai para log? | Não |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03 | "o texto digitado na busca da nova guia tem contraste AA" (claro e escuro); falha com o código antigo (1:1) | `tests/e2e/light-theme-contrast.spec.ts` |
| CA-02, CA-03 | "o cadeado de conexão HTTPS se destaca da barra de endereço" (claro e escuro); falha com o código antigo (1,72:1) | `tests/e2e/light-theme-contrast.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `ui`: duas cores em `light-dark()`
- [x] E2E dos critérios de aceite, conferido que falha antes da correção
- [x] TODO atualizado

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Travar toda cor sem `light-dark()` com uma regra de lint? | lint de CSS · teste por tela | Teste por tela: há cores fixas legítimas (janela privada, botões coloridos) e uma regra precisaria de lista de exceções grande. |

## 11. Homologação

- [ ] No Windows, Aparência Clara: digitar na busca da nova guia mostra o texto; abrir um site HTTPS mostra o cadeado verde escuro
- [ ] Aparência Escura sem mudança visível
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação |
