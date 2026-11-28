# Convenções de código

**Última revisão:** 2026-11-24 · Complementa [WORKFLOW.md](WORKFLOW.md) e [spec/02-arquitetura.md](spec/02-arquitetura.md)

O objetivo é um código que se lê de cima a baixo, onde cada arquivo trata de um assunto só. Quando uma regra daqui e o código discordarem, vale a regra: o código é que muda.

## 1. Onde cada coisa mora

| Pasta | O que vai | O que não vai |
|---|---|---|
| `src/main/domain` | Regras puras, testáveis sem Electron: endereços, suspensão, permissões, preferências | `electron`, `node:*`, relógio ou rede diretos. O tempo chega como parâmetro (`now`) |
| `src/main/application` | Casos de uso e serviços que orquestram o domínio por portas (`ports.ts`) | Tipos do Electron; quem fala com o Electron é a infraestrutura |
| `src/main/infrastructure` | Adaptadores: Electron, Ghostery, SQLite, arquivos, tor | Regras de negócio; se um `if` decide algo do usuário, ele vai para o domínio |
| `src/main/composition` e `src/main/index.ts` | Montagem: cria serviços, injeta dependências, liga o ciclo de vida do app | Regras. Um handler IPC aqui só chama um caso de uso |
| `src/main/ipc` | O roteador: remetente, esquema, erro | Lógica de cada canal |
| `src/contracts` | Canais, tipos e esquemas valibot compartilhados | Código que roda só de um lado |
| `src/ui/features/<feature>` | Componentes e hooks de uma feature | Chamadas a `window.glove` espalhadas em JSX; elas ficam em hooks |
| `src/ui/shared` | Hooks e componentes usados por duas ou mais features | Algo usado por uma feature só |
| `src/ui/app/styles/` | CSS, um arquivo por área, importados em ordem por `styles.css` | Importar CSS no componente: a ordem da cascata passaria a depender da ordem dos imports |

## 2. Tamanho e forma

Os limites abaixo valem no ESLint como erro, para todos os arquivos. A lista de exceções em `eslint.config.mjs` está vazia e não deve voltar a crescer: arquivo que estoura o limite é dividido.

| Regra | Limite | Por quê |
|---|---|---|
| Linhas por arquivo | 400 (sem contar linhas em branco e comentários) | Um arquivo com mais costuma ter dois assuntos |
| Linhas por função | 80 (idem) | Uma função que não cabe na tela é lida aos pedaços |
| Complexidade ciclomática | 12 | Mais caminhos do que isso não se testa um por um |
| Profundidade de blocos | 3 | Use retorno antecipado em vez de `if` dentro de `if` |
| Parâmetros | 4 | Acima disso, passe um objeto com nomes |

- **Componentes React**: um componente desenha. Estado, efeitos e chamadas ao processo principal vão para um hook `useAlgo` no mesmo diretório. Se o JSX passa de uma tela, separe as partes com nome (`BookmarkRow`, `ImportMenu`).
- **Repetição**: a segunda cópia de um trecho já é motivo para extrair, se as duas mudariam juntas.
- **Retorno antecipado**: trate o caso que sai primeiro (`if (!tab) return;`) e deixe o caminho principal sem recuo.

## 3. Nomes

- **Código em inglês, textos e comentários em português.** Os textos da interface ficam em `src/ui/i18n/pt-BR/`, um arquivo por área, nunca no JSX.
- **Funções dizem o que fazem**: `selectTabsToSuspend`, `normalizeDohTemplate`. Booleanos começam com `is`, `has`, `can` ou `should`.
- **Sem abreviações**, exceto as consagradas: `url`, `id`, `ipc`, `ui`, `dns`.
- **Arquivos** em kebab-case (`tab-manager.ts`). Componentes React em PascalCase (`SettingsPage.tsx`).
- **Uma constante com unidade diz a unidade**: `SUSPEND_AFTER_MS`, `MAX_DOH_TEMPLATE_LENGTH`.

## 4. Comentários

- **Explique o porquê, não o quê.** "O áudio e a câmera não avisam quando param" vale; "incrementa o contador" não.
- **Cite a origem da regra** (`FEAT-041`, `RF-RES-02`, `ADR-0005`) quando ela vem de uma spec ou decisão.
- **JSDoc (`/** … */`)** em tudo que é exportado e não é óbvio pelo nome e pelo tipo.
- **Nada de código comentado.** O histórico do git guarda o que saiu.

## 5. Tipos e erros

- **Sem `any`.** Sem `as` em dado que vem de fora (disco, IPC, rede): ele passa por um esquema valibot ou por uma guarda de tipo (`isRecord` e `isOneOf` em `src/contracts/guards.ts`, `isProviderId`). O `as` fica só onde o tipo já foi garantido de outro jeito: a coluna de uma consulta SQL do próprio Glove, `Object.keys` de um objeto constante, a resposta do IPC já validada no principal.
- **Erros esperados** usam `GloveFailure` com um código de `GloveErrorCode`. O IPC devolve `Result`, nunca uma exceção crua.
- **Nada de exceção engolida em silêncio**: ou registra no `logger`, sem dado sensível, ou explica no comentário por que pode ignorar.

## 6. Testes

- **O teste fica ao lado do código** (`x.ts` → `x.test.ts`). Os E2E ficam em `tests/e2e`.
- **Cada critério de aceite (`CA-NN`) vira pelo menos um teste**, e o nome do teste cita o critério.
- **Sem relógio nem temporizador de verdade** em teste unitário: injete `now` e um temporizador falso.
- **Arquivo de teste com mais de 600 linhas** se divide por assunto, com o `setup` comum num ajudante.
- **Cobertura mínima por camada** (`vitest.config.ts`, FEAT-069): `npm run check` roda `npm run test:coverage` e falha se `domain`, `application`, `ipc`, `contracts` ou `infrastructure` ficarem abaixo do mínimo. O relatório HTML sai em `coverage/`. Suba o mínimo quando a cobertura subir; baixar só com motivo no PR.

## 7. Recursos

O Glove é o navegador mais leve que der para fazer. Antes de adicionar algo que roda sozinho (temporizador, ouvinte, cache), pergunte se dá para fazer sob demanda. Registre o custo na seção 7 da spec.
