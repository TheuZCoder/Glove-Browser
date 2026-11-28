# FEAT-086 — Modo leitura que libera a página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/086-modo-leitura` |
| **Requisitos** | RF-RES-14 (novo), RF-RES-08 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 17 (item 3 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0007 (suspensão de abas) |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Ler um artigo custa a página inteira: scripts, vídeos, o que escapou do bloqueador. Um modo leitura comum gasta ainda mais, porque a página fica aberta por trás do leitor. Foi adiado na Fase 13 por pedir a dependência Readability.

## 2. Objetivo e fora de escopo

**Objetivo:** um botão na barra de endereço e Ctrl+Alt+R leem o artigo da página, **suspendem a página** (o processo dela sai da memória) e mostram o artigo no lugar, com a fonte e o tema do Glove. "Ver a página original" recarrega.

**Fora de escopo:**
- Imagens e links no artigo: a UI teria de buscá-los na rede, pela sessão errada. Só texto.
- Detectar sozinho que a página é um artigo (ícone que aparece só nos artigos): exigiria ler toda página ao carregar.
- Dependência nova: a heurística é própria e pequena; a Readability fica para depois, se a qualidade não bastar.

## 3. Histórias de usuário

- Como **quem lê notícias com muitas abas**, quero **ler o texto sem a página pesada** para **o computador não ficar lento**.

## 4. Critérios de aceite

- **CA-01** — Numa página com artigo, o modo leitura mostra título, subtítulos, parágrafos, citações, listas e código, sem menu, barra lateral, rodapé, formulário nem texto escondido; a página sai da memória (nenhum processo de página para a aba).
- **CA-02** — Numa página sem texto corrido bastante (200 caracteres em parágrafos), um aviso diz que não há artigo e a página continua aberta.
- **CA-03** — "Ver a página original" (ou Recarregar) recarrega a página e esquece o artigo.
- **CA-04** — No modo cofre (FEAT-060), o modo leitura não abre: nada da página fica guardado.
- **CA-05** — A página que recusa sair (`beforeunload`) continua aberta, como na suspensão.

## 5. Comportamento e interface

- Botão de livro na barra de endereço, ao lado da estrela, só numa página carregada.
- Ctrl+Alt+R faz o mesmo (a tecla do Firefox no Windows e no Linux). Pelo atalho, sem artigo, nada acontece.
- A aba fica como suspensa (lua na aba). A faixa de cima diz "Modo leitura: só o texto do artigo. A página saiu da memória."

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivo | Responsabilidade |
|---|---|---|
| Contratos | `contracts/fossil.ts` | `TabFossil.article` e `ArticleBlock` |
| Domínio | `domain/reader/article.ts` | Limpa o que a página devolveu, decide se é artigo |
| Infraestrutura | `infrastructure/electron/page-reader.ts` | Script no mundo isolado que acha o artigo |
| Aplicação | `application/tab-loader.ts` | `openReader`: lê, suspende com o artigo como cópia |
| UI | `features/fossil/ReaderArticle.tsx` | Desenha os blocos |

A raiz do artigo é o maior `<article>`, senão o `<main>`, senão o elemento com mais texto em `<p>`. É a mesma cópia leve da aba fóssil (FEAT-052), com os blocos a mais.

### 6.2 Contratos IPC

`tabs:open-reader` (sem entrada) → `boolean`. Novo código de erro `NO_ARTICLE`, só na UI, para o aviso.

## 7. Privacidade, segurança e recursos

- **Rede:** nenhum pedido. O artigo é só texto; nenhuma imagem ou link é buscado pela UI.
- **Segurança:** o script roda num mundo isolado; o resultado vem da página e é validado (`cleanArticle`) antes de ser guardado: só os 5 tipos de bloco, texto até 100 mil caracteres e 2 mil blocos. A UI desenha como texto do React, sem HTML.
- **Memória/CPU:** negativo. A aba lida passa a custar o texto (dezenas de KB) em vez do processo da página. No benchmark, cada página simples suspensa devolve ~12 MB (10 abas, 9 suspensas: 429 → 324 MB); num site de notícias, de 50 a 300 MB.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Limpeza e limites do artigo | `domain/reader/article.test.ts` |
| Unitário | CA-01 a CA-04 no `TabManager` | `application/tab-manager.reader.test.ts` |
| Unitário | Ctrl+Alt+R e Ctrl+Alt não casando com atalho de Ctrl | `domain/shortcuts.test.ts` |
| E2E | CA-01 a CA-03 numa página com menu, barra lateral e rodapé | `tests/e2e/reader-mode.spec.ts` |

## 9. Tarefas

- [x] Contrato, limpeza e heurística
- [x] `openReader` no carregador e no `TabManager`
- [x] IPC, atalho e botão
- [x] Visual do artigo nos temas claro e escuro

## 10. Decisões e perguntas em aberto

- Ctrl+Alt+R: o mapa de atalhos passou a exigir Alt exato com Ctrl; antes, Ctrl+Alt+R também recarregava.

## 11. Homologação

- [ ] Em 3 sites de notícias reais no Windows, o artigo aparece inteiro e sem lixo
- [ ] O gerenciador de tarefas mostra a aba sem memória de página
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Criada e implementada a pedido do Matheus ("faça todas as recomendações").
