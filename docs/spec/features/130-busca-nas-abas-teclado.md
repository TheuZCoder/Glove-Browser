# FEAT-130 — Fechar aba pela busca nas abas com o teclado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/130-busca-nas-abas-teclado` |
| **Requisitos** | RNF-A11Y-01, RNF-A11Y-02 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-04 |

## 1. Problema

Na busca nas abas (FEAT-106, Ctrl+Shift+A), o X que fecha uma aba ficava **dentro** de cada opção da lista. O axe acusava `nested-interactive` (WCAG 4.1.2): uma opção de `listbox` não pode ter controle dentro, e o leitor de tela não anuncia nem alcança esse botão. Quem usa só o teclado também não tinha como fechar uma aba pela lista: o foco fica no campo de texto e o X não estava em lugar nenhum da ordem de Tab.

A auditoria de acessibilidade (FEAT-030) não abria esse painel, por isso o erro passou.

## 2. Objetivo e fora de escopo

**Objetivo:** a lista da busca nas abas sem violação do axe nos dois temas, e Delete fechando a aba escolhida pelas setas, como já faz na faixa de abas.

**Fora de escopo:**
- Mudar o visual do painel: as capturas antes/depois são iguais, só o subtítulo ganhou a dica do Delete.
- Auditar as outras telas sem cobertura: a varredura desta execução (localizar na página, rastreadores, "O que o Glove enviou", abas guardadas e página de erro) não achou violação.

## 3. Histórias de usuário

- Como **quem usa só o teclado**, quero **fechar a aba que achei na busca sem largar o teclado** para **arrumar a janela rápido**.
- Como **quem usa leitor de tela**, quero **ouvir uma lista só de abas, com o atalho de fechar anunciado** para **não esbarrar num botão escondido dentro da opção**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | A busca nas abas aberta, tema claro e escuro | O axe audita a tela | Nenhuma violação WCAG 2.1 A/AA | E2E |
| CA-02 | Duas abas e nenhuma escolhida pelas setas | Aperta Delete no campo | Nada fecha (Delete continua sendo do texto) | E2E |
| CA-03 | Uma aba escolhida pelas setas | Aperta Delete | A aba fecha, a lista continua aberta com o foco no campo e a escolha passa para a que veio para o lugar (ou a última) | E2E + unitário |
| CA-04 | O mouse sobre uma linha | Clica no X | A aba fecha, como antes | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Ctrl+Shift+A (ou o botão da barra) abre a busca; as setas escolhem uma aba.
2. Delete fecha a aba escolhida; a escolha fica na seguinte e a lista segue aberta.
3. Sem aba escolhida, Delete apaga o caractere à direita, como em qualquer campo.

Por dentro, cada linha virou `li role="presentation"` (o clique e o destaque) com a `div role="option"` (ícone, título, endereço, "suspensa") e o X ao lado, fora da opção. O X é só do mouse (`tabIndex=-1`, `aria-hidden`, dica no `title`), o mesmo desenho do X da faixa de abas (FEAT-030). A opção anuncia `aria-keyshortcuts="Delete"`.

Capturas antes/depois (iguais, tirando o subtítulo): `glove/busca-nas-abas/` nos arquivos do projeto.

**Estados de erro e como aparecem ao usuário:** não se aplica.

**Acessibilidade:** é o objetivo; o foco nunca sai do campo, como no padrão de combobox com `aria-activedescendant`.

**Textos:** `tabSearch.subtitle` ganhou "Delete fecha a escolhida."

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui` | `features/tab-search/filter-tabs.ts` | `selectionAfterRemoval`, função pura da escolha depois de fechar |
| `ui` | `features/tab-search/use-tab-search.ts` | Delete no campo fecha a escolhida |
| `ui` | `features/tab-search/TabSearch.tsx`, `app/styles/panels.css` | X fora da opção; `.tab-search-option` mantém o mesmo desenho |

Nenhuma cor nova.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não; usa o `onClose` que o X já usava. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: um `div` a mais por linha, só com o painel aberto, e um caso a mais no `keydown` do campo. Nada residente; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | Auditoria do axe ganhou a tela "busca nas abas" | `tests/e2e/accessibility.spec.ts` |
| CA-02, CA-03 | Delete sem escolha não fecha; com escolha fecha e passa a escolha | `tests/e2e/tab-search.spec.ts` |
| CA-03 | `selectionAfterRemoval` | `src/ui/features/tab-search/filter-tabs.test.ts` |
| CA-04 | Clique no X (agora achado pela dica) | `tests/e2e/tab-search.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `ui`: X fora da opção, Delete fecha a escolhida
- [x] Testes dos critérios de aceite
- [x] TODO atualizado

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como o teclado fecha uma aba da lista? | Delete; Ctrl+W; botão na ordem de Tab | Delete, igual à faixa de abas; Ctrl+W já fecha a aba ativa e mudaria de sentido aqui |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação e implementação |
