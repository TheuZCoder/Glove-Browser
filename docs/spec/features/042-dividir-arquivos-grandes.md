# FEAT-042 — Dividir os dois maiores arquivos do processo principal

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/042-dividir-arquivos-grandes` |
| **Requisitos** | RNF-QUA (regras em módulos pequenos com testes) |
| **Pilar principal** | Qualidade |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0004 (camadas) |
| **Autor / data** | Glove · 2026-11-24 |

## 1. Problema

`src/main/index.ts` (984 linhas) e `src/main/application/tab-manager.ts` (924 linhas) juntavam assuntos demais. Ficava difícil achar o que mudar e revisar uma mudança sem ler o arquivo todo.

## 2. Objetivo e fora de escopo

**Objetivo:** separar as partes que já eram independentes, sem mudar nenhum comportamento.

**Fora de escopo:**
- Mudar regras, textos, IPC ou o formato de dados.
- Quebrar o ciclo de vida das abas (`load`, `wake`, `suspend`, eventos da view) em vários arquivos: ele compartilha o estado privado do `TabManager` e ficaria espalhado.

## 3. Histórias de usuário

- Como **quem mantém o Glove**, quero arquivos com um assunto só, para mudar uma parte sem ter de entender todas.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | a suíte atual | depois da divisão | todos os testes unitários e E2E passam sem mudança | unitário + E2E |
| CA-02 | `index.ts` | depois da divisão | só monta os serviços, as janelas e o ciclo de vida; sessões, handlers por área e opções de teste ficam em `main/composition/` | revisão |
| CA-03 | `tab-manager.ts` | depois da divisão | o registro da aba, as fotos dela e a pilha de abas fechadas ficam em módulos próprios | revisão |

## 5. Comportamento e interface

Nenhuma mudança visível.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `main/composition` (novo) | `browsing-sessions.ts` | Partições, endurecimento, bloqueador, portão de permissões, proxy e Tor, downloads e limpeza da janela privada |
| | `window-handlers.ts` | Pedidos IPC que agem só na janela que pediu: abas, sobreposição, outro aplicativo, downloads |
| | `bookmark-handlers.ts` | Pedidos IPC de favoritos, importar e exportar |
| | `test-switches.ts` | As opções `--glove-test-*`, que não valem no app empacotado |
| | `runtime.ts` | O tipo da janela (`BrowserRuntime`) e `showInUi`, que trocou cinco funções iguais |
| `application` | `tab-record.ts` | O registro da aba, `newTabRecord`, `liveView` e as fotos para UI, tarefas e suspensão |
| | `closed-tabs.ts` | A pilha de abas fechadas (RF-NAV-06) |
| `main` | `index.ts` | Composition root: de 984 para 650 linhas |
| `application` | `tab-manager.ts` | Ciclo de vida das abas: de 924 para 816 linhas |

`main/composition/` faz parte do composition root, então pode importar `electron`, como o `index.ts` (spec/02-arquitetura.md §7).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não; igual ao de antes |
| Expõe algo novo à página web ou à UI via IPC? | Não; os mesmos canais, pelo mesmo roteador |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Nenhum: o electron-vite junta tudo num arquivo só, como antes |
| Algum dado pode ir para log? Qual? | As mesmas mensagens de antes |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | suíte completa | `npm run check`, `tests/e2e/` |

## 9. Tarefas

- [x] Spec
- [x] `index.ts` dividido em `main/composition/`
- [x] `tab-manager.ts` dividido em `tab-record.ts` e `closed-tabs.ts`
- [x] Arquitetura e TODO atualizados

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Até onde dividir o `TabManager`? | só os dados e a pilha · também o ciclo de vida | Só os dados e a pilha. O ciclo de vida usa o estado privado da classe em todo lugar |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux · macOS
- [ ] Sem regressão no benchmark de memória/inicialização
