# FEAT-021 — Sugestões locais na barra de endereço

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/021-sugestoes-na-barra` |
| **Requisitos** | RF-DAT-04 |
| **Pilar principal** | Usabilidade, sem mandar o que se digita para fora |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | ADR-0012, ADR-0005 |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Com histórico (FEAT-019) e favoritos (FEAT-020), o Glove já sabe por onde o usuário passou, mas a barra de endereço não usa isso: é preciso digitar o endereço inteiro ou abrir as páginas de histórico e favoritos.

## 2. Objetivo e fora de escopo

**Objetivo:** enquanto o usuário digita, mostrar até 6 páginas do histórico e dos favoritos que têm todas as palavras digitadas, com escolha por teclado ou clique.

**Fora de escopo:**
- Sugestões do buscador. RF-DAT-04 as quer opcionais e desligadas por padrão, e elas mandariam cada tecla para a rede (ADR-0005). Ficam para quando alguém pedir.
- Completar o endereço dentro do campo enquanto se digita.
- Sugestões de abas abertas.

## 3. Histórias de usuário

- Como **usuário**, quero **voltar a um site digitando parte do nome**, sem lembrar o endereço inteiro.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | páginas visitadas e favoritas | o usuário digita palavras | aparecem até 6 sugestões com todas as palavras no título ou no endereço: favoritos primeiro, depois as mais visitadas, sem repetir endereço | unitário e E2E |
| CA-02 | a lista aberta | ↓/↑ e Enter | a sugestão marcada abre na aba; sem marcação, Enter usa o texto digitado, como antes | E2E |
| CA-03 | a lista aberta | Esc ou o campo perde o foco | a lista fecha e o texto digitado continua | E2E |
| CA-04 | a lista aberta | clique numa sugestão | ela abre | E2E |
| CA-05 | nada combina, campo vazio ou mais de 200 caracteres | digitar | não há lista nem consulta | unitário e E2E |
| CA-06 | a IPC | texto com mais de 200 caracteres | o pedido é rejeitado | unitário |

## 5. Comportamento e interface

1. A consulta vai ao principal 120 ms depois da última tecla e só enquanto o usuário edita a barra. Focar a barra sem digitar não consulta nada.
2. A lista aparece logo abaixo da barra. Como a página nativa fica por cima da UI, ela usa o mesmo mecanismo dos painéis (BUG-001): a página sai da janela e a foto dela fica por baixo, só enquanto a lista está aberta.
3. Cada sugestão mostra um ícone (estrela ou relógio), o título e o endereço.
4. A janela privada também recebe sugestões: ela lê o histórico e os favoritos, mas continua sem gravar nada.

**Acessibilidade:** o campo é um `combobox` com `aria-expanded`, `aria-controls` e `aria-activedescendant`; a lista é um `listbox` com `option`s e `aria-selected`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `suggestions.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | canal `suggestions:query` |
| `application` | `address-suggestions.ts`, `ports.ts` | juntar favoritos e histórico, sem repetir, até 6 |
| `infrastructure` | `storage/text-match.ts`, `sqlite-history-repository.ts`, `sqlite-bookmark-repository.ts` | mesma regra de palavras para os dois arquivos; histórico ordenado por visitas |
| `ui` | `toolbar/AddressBar.tsx`, `toolbar/use-address-suggestions.ts` | lista, teclado e espera entre teclas |

| Canal | Entrada | Saída |
|---|---|---|
| `suggestions:query` | texto ≤ 200 | `Result<{ url, title, source }[]>` |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. O que se digita nunca sai do computador. |
| Grava em disco? Modo privado? | Não grava nada; só lê o histórico e os favoritos. |
| Expõe algo novo via IPC? | Um canal de leitura, com esquema e só para a UI do navegador. |
| Permissão sensível? | Não. |
| Memória/CPU | Uma consulta por pausa na digitação (120 ms), no máximo 8 palavras, com `LIMIT`. Nada em memória entre consultas; a lista some ao fechar. A foto da página é tirada uma vez por abertura da lista. |
| Log | Só falhas de leitura, sem o texto digitado. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-05 | junção e limites | `src/main/application/address-suggestions.test.ts` |
| CA-01 | consulta nos arquivos | `sqlite-history-repository.test.ts`, `sqlite-bookmark-repository.test.ts` |
| CA-06 | esquema | `src/main/ipc/router.test.ts` |
| CA-01 a CA-05 | E2E | `tests/e2e/address-suggestions.spec.ts` |

## 9. Tarefas

- [x] Consulta nos dois arquivos e junção
- [x] Canal e lista na barra
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Sugestões do buscador | Fora: mandariam cada tecla para a rede; o requisito as quer desligadas por padrão |
| 2 | Ordem | Favoritos primeiro (escolha explícita do usuário), depois histórico por número de visitas |

## 11. Homologação

- [ ] Com alguns dias de histórico, digitar rápido não trava a barra
- [ ] Windows: a lista aparece por cima da página e some ao clicar fora

## Histórico

- 2026-11-22: criada e implementada.
