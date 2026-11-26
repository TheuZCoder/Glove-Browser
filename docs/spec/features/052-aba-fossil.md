# FEAT-052 — Aba fóssil

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/052-aba-fossil` |
| **Requisitos** | RF-RES-08 (novo), RF-RES-01 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 8 (ideia 2 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | ADR-0007 (suspensão de abas) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Voltar a uma aba suspensa recarrega a página inteira: rede, CPU e rastreadores de novo, mesmo quando o usuário só queria reler um trecho.

## 2. Objetivo e fora de escopo

**Objetivo:** ao suspender, o Glove guarda o título e o texto da página. Abrir a aba suspensa mostra esse texto na hora, sem processo de página. A página só recarrega quando o usuário pede ("Recarregar a página", F5, o botão Recarregar) ou navega.

**Fora de escopo:**
- Foto da página. O Chromium não desenha uma aba que está fora da janela: no momento da suspensão não há imagem para capturar, e fotografar a cada troca de aba gastaria CPU em toda troca.
- Guardar a cópia em disco. Ela vive só na memória, como a própria aba suspensa.
- Abas restauradas da sessão anterior (FEAT-024): elas nunca abriram nesta execução, então não têm texto e recarregam como antes.

## 3. Histórias de usuário

- Como **quem deixa muitas abas abertas para ler depois**, quero **reler uma aba suspensa sem esperar recarregar** para **o Glove poder suspender cedo sem me atrapalhar**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Aba de fundo com texto | Ela é suspensa | O estado da aba diz que há cópia (`hasFossil`) | unitário |
| CA-02 | Aba suspensa com cópia | O usuário a abre | A UI mostra o título e o texto, nenhuma view é criada, a aba continua suspensa | unitário · E2E |
| CA-03 | A cópia na tela | O usuário clica "Recarregar a página" ou recarrega | A página volta com o histórico e a cópia some | unitário · E2E |
| CA-04 | A cópia na tela | O usuário navega pela barra de endereço | O endereço novo carrega e a cópia some | unitário |
| CA-05 | Página sem texto, ou que não respondeu em 1,5 s | Ela é suspensa | Não há cópia: abrir a aba recarrega, como antes | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Antes de fechar a página para suspender, o Glove lê `document.body.innerText` num mundo isolado (os scripts da página não alcançam esse código), até 100 mil caracteres, com 1,5 s de limite.
2. A aba suspensa guarda `{ title, text }`. O estado publicado ganha `hasFossil`.
3. Ao ativar a aba, o `TabManager` não acorda a página se há cópia. A UI pede a cópia (`tabs:fossil`) e mostra uma faixa "Aba suspensa para economizar memória..." com o botão "Recarregar a página", e o texto numa coluna legível, selecionável.
4. Recarregar acorda a aba como antes (FEAT-007) e descarta a cópia.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| A página não respondeu à leitura do texto | A aba recarrega ao ser aberta, como antes | Nada |

**Acessibilidade:** a cópia é uma região `main` "Cópia da aba suspensa"; a faixa é `role="status"`; o texto fica num `article`.

**Textos:** `pt-BR/insights.ts` (`fossil`); a dica da aba suspensa perdeu "Recarrega ao abrir".

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `fossil.ts`, `browser-state.ts` (`hasFossil`), canal `tabs:fossil` | Cópia e o pedido da UI |
| `application` | `ports.ts` (`TabView.fossil`), `tab-record.ts`, `tab-loader.ts`, `tab-manager.ts`, `tab-page.ts` | Guardar, mostrar e descartar a cópia; a busca e o zoom saíram do `TabManager` para caber no limite de tamanho |
| `infrastructure` | `electron/page-fossil.ts`, `electron/tab-surface.ts` | Ler o texto num mundo isolado |
| `ui` | `features/fossil/FossilView.tsx`, `app/PageArea.tsx`, `styles/fossil.css` | A cópia na área da página |

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:fossil` | nenhuma | `TabFossil \| null` da aba ativa suspensa |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. Ela evita requisições: abrir a cópia não fala com o site. |
| Grava algo em disco? Como se comporta no modo privado? | Não. A cópia fica na memória e some com a aba ou ao recarregar; numa janela privada, some com ela. |
| Expõe algo novo à página web ou à UI via IPC? | A UI pede o texto da aba ativa. O código que lê o texto roda num mundo isolado da página. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Até 100 mil caracteres por aba suspensa (cerca de 200 KB no pior caso, muito menos que um processo de página, que custa dezenas de MB). Uma leitura de texto por suspensão. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-05 | `TabManager` com view falsa | `src/main/application/tab-manager.fossil.test.ts` |
| CA-02, CA-03 | A aba suspensa mostra o texto sem processo e recarrega ao pedir | `tests/e2e/tab-suspension.spec.ts` |

Os E2E antigos da suspensão e da pressão de memória agora clicam "Recarregar a página" depois de abrir a aba suspensa.

## 9. Tarefas

- [x] Spec
- [x] `application`, `infrastructure`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-RES-08 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Foto ou texto | Foto · Texto · Os dois | Texto: no fundo não há foto, e capturar a cada troca de aba gastaria CPU |
| 2 | Interruptor nas configurações | Sim · Não | Não por ora: recarregar é um clique, e a cópia só aparece quando a página tem texto |

## 11. Homologação

- [ ] Verificado em build de produção com abas reais (artigo, webmail, rede social)
- [ ] Testado em: Windows · Linux
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
