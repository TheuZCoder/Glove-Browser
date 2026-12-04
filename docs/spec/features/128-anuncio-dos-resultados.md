# FEAT-128 — Leitor de tela anuncia quantos resultados a busca achou

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/128-anuncio-dos-resultados` |
| **Requisitos** | RNF-A11Y-02 |
| **Pilar principal** | Recursos (acessibilidade da interface) |
| **Fase do TODO** | Fase 16 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Claude, rotina diária de aparência e acessibilidade, a pedido do Matheus · 2026-12-04 |

## 1. Problema

Na busca do histórico (FEAT-019) e na busca nas abas (FEAT-106), a lista muda a cada letra, mas quem usa leitor de tela não ouve nada: precisa sair do campo e percorrer a lista para saber se achou alguma coisa. A busca das configurações (FEAT-081) já anuncia "N seções encontradas"; as outras duas não. Além disso, quando a busca nas abas não acha nada, o campo continuava com `aria-controls` apontando para a lista que tinha sumido (referência quebrada).

## 2. Objetivo e fora de escopo

**Objetivo:** ao digitar na busca do histórico ou na busca nas abas, o leitor de tela anuncia, sem tirar o foco do campo, quantos resultados há ("1 página encontrada", "3 abas encontradas", "Nenhuma aba encontrada"), como já faz a busca das configurações.

**Fora de escopo:**
- Busca dos favoritos e da barra de endereço: a de favoritos já tem uma região `status`; a barra de endereço é uma lista de sugestões com outro padrão (combobox com `aria-activedescendant`).
- Mudar o visual: o anúncio fica numa região invisível (`visually-hidden`).

## 3. Histórias de usuário

- Como **quem navega com leitor de tela**, quero **ouvir quantos resultados a busca achou enquanto digito** para **saber na hora se preciso mudar o texto, sem sair do campo**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Duas páginas no histórico | Digita na busca do histórico | A região `status` diz "1 página encontrada", "N páginas encontradas" ou "Nenhuma página encontrada"; sem texto, fica vazia; o foco continua no campo | E2E |
| CA-02 | Duas abas abertas | Digita na busca nas abas | A região `status` diz "1 aba encontrada", "N abas encontradas" ou "Nenhuma aba encontrada"; sem resultado, o campo não tem `aria-controls` | E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. Com o campo vazio, a região `status` fica vazia (a lista inteira não é resultado de busca, e o leitor não fala ao abrir).
2. A cada mudança no texto, a região passa a dizer a contagem. No histórico, a contagem só aparece quando a resposta da busca atual chega (a busca espera 150 ms depois da última tecla); enquanto isso fica a da busca anterior, para não anunciar a contagem da lista antiga com o texto novo.
3. No histórico, que carrega em páginas, quando há mais resultados além dos mostrados diz "Mais de N páginas encontradas".

**Estados de erro e como aparecem ao usuário:** se a busca do histórico falhar, o aviso de erro de sempre aparece e a região não muda.

**Acessibilidade:** `role="status"` (região viva educada, não interrompe a fala). O foco não sai do campo.

**Textos:** `t.history.found(count, hasMore)` e `t.tabSearch.found(count)`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `ui` | `src/ui/features/history/HistoryPage.tsx`, `use-history-search.ts` | Região `status`; o hook diz se a lista já responde ao texto atual (`isCurrent`) |
| `ui` | `src/ui/features/tab-search/TabSearch.tsx` | Região `status`; `aria-controls` só com a lista na tela |
| `ui` | `src/ui/i18n/pt-BR/pages.ts`, `panels.ts` | Textos da contagem |

Nenhuma cor nova, nenhum CSS novo (usa a classe `visually-hidden` existente).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não grava nada. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Zero: um `<span>` com texto curto por busca aberta e um estado de string no hook do histórico. Nada residente, periódico ou animado; benchmark não se aplica. |
| Algum dado pode ir para log? Qual? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | Lê a região `status` do histórico com três buscas | `tests/e2e/search-announcements.spec.ts` |
| CA-02 | Lê a região `status` da busca nas abas e o `aria-controls` sem resultado | `tests/e2e/search-announcements.spec.ts` |

Os dois testes falham sem a mudança e passam com ela.

## 9. Tarefas

- [x] Spec
- [x] `ui`: regiões `status`, `isCurrent` e `aria-controls`
- [x] Testes dos critérios de aceite
- [x] Documentação atualizada (TODO)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Tornar viva a frase visível "Nenhuma página encontrada." ou criar uma região invisível? | Visível · invisível | Invisível e sempre presente: a região viva precisa existir antes da mudança para o leitor ler, e assim também anuncia a contagem quando há resultados. Mesmo padrão da busca das configurações. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows (NVDA ou Narrador) · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
- [ ] Teste de privacidade (tráfego) passou
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-04 | Criação e implementação (rotina diária de aparência e acessibilidade) |
