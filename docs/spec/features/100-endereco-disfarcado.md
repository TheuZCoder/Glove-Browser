# FEAT-100 — Aviso de endereço disfarçado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/100-endereco-disfarcado`, `feature/100-dominio-em-unicode` (2º incremento), `feature/100-aviso-nas-sugestoes` (3º incremento), `feature/100-idn-digitado` (4º incremento), `feature/100-aviso-historico-favoritos` (5º incremento) |
| **Requisitos** | RF-PRV-26 (novo) |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 18 (rotina diária de novas funções) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-28 |

Os números 097 a 099 ficaram para os itens 14 a 16 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md), em andamento noutra frente; este é o 100 para não colidir.

## 1. Problema

Um golpe de phishing comum registra um domínio com letras cirílicas ou gregas iguais às latinas: `аррӏе.com` (tudo em cirílico) ou `аpple.com` (só o primeiro "а"). O Chromium guarda o endereço em Punycode (`xn--80ak6aa92e.com`) e o Glove mostra isso na barra sem explicação nenhuma; o cadeado verde aparece normalmente, porque o golpista tem certificado válido. Quem não sabe o que é `xn--` não percebe nada.

## 2. Objetivo e fora de escopo

**Objetivo:** quando o domínio da página usa letras de outro alfabeto que imitam as latinas, a barra troca o cadeado por um aviso laranja "Disfarçado"; passar o mouse (ou o leitor de tela) diz como o domínio se mostra e qual domínio latino ele imita: "Endereço disfarçado: аррӏе.com usa letras de outro alfabeto e se parece com apple.com, mas não é. Não digite senha nem dados de pagamento."

Duas regras, as que pegam o golpe clássico (no espírito da política de IDN do Chrome):

1. **Mistura de alfabetos que se confundem** num mesmo rótulo: latino com cirílico, latino com grego ou cirílico com grego.
2. **Rótulo todo em cirílico ou grego feito só de letras gêmeas das latinas** (`а с ԁ е һ і ј ӏ о р ԛ ѕ ս ѵ ԝ х у ү`, `α ϲ ι κ ν ο ρ υ χ`), quando o domínio de topo é latino (`.com`, `.br`). Num topo do mesmo alfabeto (`.рф`), é um nome legítimo.

Nomes internacionais comuns (`münchen.de`, `пример.рф`, `中国.cn`, grego de verdade como `εχαμπλε.gr`) não avisam.

**Fora de escopo (próximos incrementos, no TODO):**
- ~~Mostrar na barra o nome em Unicode dos domínios internacionais legítimos~~: feito no 2º incremento (§5.1).
- ~~Aceitar nome internacional digitado sem esquema~~: feito no 4º incremento (§5.3).
- Unicode também na dica da aba, no histórico e nos favoritos (hoje mostram o endereço real).
- ~~Aviso também nas sugestões da barra~~: feito no 3º incremento (§5.2).
- ~~Aviso também nas páginas de histórico e de favoritos~~: feito no 5º incremento (§5.4).
- Letras latinas estendidas que imitam as básicas (`ɑ`, `ı`) e a tabela completa de confusáveis do Unicode (UTS #39): pede uma tabela grande; só se o golpe aparecer.
- Bloquear a página: o aviso não impede nada, porque há sites legítimos com mistura (marcas que usam um caractere estilizado).

## 3. Histórias de usuário

- Como **quem clica num link de e-mail**, quero **ver que `аррӏе.com` não é `apple.com`** para **não digitar a minha senha num site falso**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Domínio todo em cirílico que imita um latino (`xn--80ak6aa92e.com`) | A página abre | O cadeado vira o aviso "Disfarçado", que diz `аррӏе.com` e "se parece com apple.com" | unitário + E2E |
| CA-02 | Um "а" cirílico no meio de um nome latino (`www.xn--pple-43d.com`) | A página abre | O mesmo aviso, com `www.apple.com` | unitário + E2E |
| CA-03 | Endereço ASCII, acento latino, cirílico em `.рф`, grego real, chinês, símbolo | A página abre | Nenhum aviso | unitário + E2E |
| CA-04 | O aviso na barra | Leitor de tela e axe | Tem nome acessível com a explicação toda; sem violação WCAG 2.1 AA | E2E |
| CA-05 | Punycode inválido | A regra decodifica | Recusa sem lançar erro | unitário |
| CA-06 | Domínio internacional legítimo (`xn--mnchen-3ya.de`, `пример.рф`, `中国.cn`) | A página abre | A barra mostra `münchen.de` etc.; Enter nesse texto abre o mesmo site | unitário + E2E |
| CA-07 | Disfarce, mistura de alfabetos não latinos, latino estendido que imita (`ɑ`), Punycode inválido | A página abre | A barra continua em Punycode | unitário + E2E |
| CA-09 | Digito `münchen.de`, `пример.рф/путь` ou `中国.cn` sem `https://` | Aperto Enter | Abre o site (em HTTPS, convertido para Punycode); `3.14`, `😀.com` e frase com espaço continuam sendo busca | unitário + E2E |
| CA-10 | Uma página disfarçada no histórico e nos favoritos, ao lado da verdadeira com o mesmo título | Abro a página de histórico ou a de favoritos | A entrada falsa mostra o aviso "Disfarçado" no lugar do domínio, com a explicação no nome acessível; a verdadeira mostra o domínio; sem violação WCAG 2.1 AA | unitário + E2E |
| CA-08 | Uma página disfarçada no histórico, nos favoritos ou aberta noutra aba | Digito um texto que a sugere (`apple`, o título dela) | A sugestão mostra o aviso "Disfarçado" ao lado do endereço, com a explicação no nome acessível; as sugestões comuns não | unitário + E2E |

## 5. Comportamento e interface

**Fluxo principal**
1. O processo principal publica o estado da aba; para um endereço com `xn--` (ou fora do ASCII), a regra decodifica os rótulos e decide.
2. A UI recebe `lookalike: { shown, looksLike } | null` e, quando há disfarce, mostra o aviso no lugar do cadeado.

### 5.1 Nome internacional legível (2º incremento, 2026-11-29)

A barra mostra `münchen.de` no lugar de `xn--mnchen-3ya.de`. Mostrar Unicode é justamente o que torna um golpe de letras parecidas convincente, então a regra é conservadora: cada rótulo precisa ser ASCII, latino com acento (tirando os acentos sobra ASCII; mais `ß æ ø œ`) ou todo num alfabeto só da lista (cirílico, grego, árabe, hebraico, tailandês, devanágari, coreano, ou chinês/japonês juntos), sem letra latina no meio; e o domínio não pode ser disfarce pelas regras da §2. Qualquer outra coisa (alfabeto fora da lista, latino estendido como `ɑ` ou `ı`, mistura de dois alfabetos não latinos, caractere invisível) continua em Punycode, como antes. Só o domínio muda: caminho, busca e porta ficam como estão. Copiar da barra copia o texto legível, que o Glove e os outros navegadores abrem do mesmo jeito.

### 5.2 Aviso nas sugestões da barra (3º incremento, 2026-11-30)

O golpe não acaba na primeira visita: quem abriu `аррӏе.com` por um link de e-mail fica com a página no histórico, com o título "Apple". Dias depois, digitar `apple` na barra sugere a página falsa, e o endereço da sugestão é só um `xn--...` que ninguém lê. Agora a sugestão de histórico, de favorito ou de aba aberta cujo domínio é um disfarce mostra o mesmo aviso laranja "Disfarçado" no lugar do endereço, com a explicação completa no `title` e no nome acessível da opção. A sugestão continua na lista (o usuário pode querer mesmo aquele site), só deixa de parecer confiável.

A regra é a mesma do cadeado (`lookalikeHostOf`), aplicada no processo principal ao montar as sugestões; a UI só mostra o campo `lookalike` que recebe. O atalho de busca (FEAT-117) não passa pela regra, porque o endereço é do buscador.

### 5.3 Nome internacional digitado sem protocolo (4º incremento, 2026-12-04)

Digitar `münchen.de` e apertar Enter pesquisava "münchen.de" no buscador, porque o reconhecimento de domínio da barra só aceitava letras ASCII; era preciso escrever `https://` na frente. Agora os rótulos aceitam letras, marcas e dígitos de qualquer alfabeto, e o domínio de topo pode ser em letras de qualquer alfabeto (`.рф`, `.中国`, `.भारत`) ou em Punycode (`.xn--p1ai`). O parser de URL converte para Punycode e recusa o que não for domínio válido, que continua virando busca. O topo precisa de letras (`3.14` é busca) e emoji não conta como letra (`😀.com` é busca), como antes. O disfarce também abre quando digitado, como abriria por um link: quem avisa é o cadeado (§2).

### 5.4 Aviso nas páginas de histórico e de favoritos (5º incremento, 2026-12-04)

Na página de histórico e na de favoritos, cada entrada mostra o título e, embaixo, o domínio. Para a página falsa, o domínio era `xn--80ak6aa92e.com` ao lado de uma entrada verdadeira com o mesmo título ("Entrar", "Apple"): ninguém sabe qual é qual. Agora a entrada cujo domínio é um disfarce mostra o mesmo aviso laranja "Disfarçado" no lugar do domínio, com a explicação no `title` e no nome acessível do botão. A entrada continua ali e abre normalmente.

O processo principal aplica a regra (`withLookalikeWarning`, a mesma das sugestões) às páginas que já devolve em `history:search` (no máximo 100 por vez) e em `bookmarks:list`; a UI só mostra o campo `lookalike`. O componente do aviso foi para `ui/shared`, porque três telas o usam.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| Punycode inválido (o Chromium não chegaria a abrir) | Nada muda | Nada |
| A mistura não se traduz toda para o latino | Aviso sem o "se parece com" | Nada |

**Acessibilidade:** o aviso é um `role="img"` com o texto completo no nome acessível e no `title`; o texto visível "Disfarçado" é laranja com contraste de 10:1 (claro) e 8:1 (escuro) sobre o próprio fundo.

**Textos:** `addressBar.lookalike.chip` e `addressBar.lookalike.explanation` em `ui/i18n/pt-BR/chrome.ts`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `lookalike-host/punycode.ts`, `lookalike-host/lookalike-host.ts` | Decodificar Punycode (RFC 3492, sem `node:url`, porque o domínio não depende do Node) e decidir o disfarce |
| `domain` | `lookalike-host/readable-url.ts` | Decidir se o domínio pode aparecer em Unicode e montar o endereço da barra |
| `application` | `tab-record.ts` | `tabStateOf` preenche `lookalike` (nulo na nova guia) e `displayUrl` |
| `contracts` | `browser-state.ts` | Tipo `LookalikeHost`, campos `TabState.lookalike` e `TabState.displayUrl` |
| `application` | `address-suggestions.ts` | 3º incremento: marca `lookalike` nas sugestões de histórico, favorito e aba |
| `contracts` | `suggestions.ts` | 3º incremento: campo opcional `AddressSuggestion.lookalike` |
| `ui` | `toolbar/SuggestionList.tsx` | 3º incremento: o aviso no lugar do endereço da sugestão |
| `domain` | `navigation.ts` | 4º incremento: `DOMAIN_NAME` aceita rótulos e topo em qualquer alfabeto |
| `ui` | `shared/LookalikeWarning.tsx` (era `toolbar/`), `AddressBar.tsx`, `use-address-input.ts`, `toolbar.css` | Mostrar o aviso; a barra mostra `displayUrl` |
| `application` | `lookalike-warning.ts` | 5º incremento: `withLookalikeWarning`, a marca de disfarce de uma página guardada, usada pelas sugestões, histórico e favoritos |
| `contracts` | `history.ts`, `bookmarks.ts` | 5º incremento: campo opcional `lookalike` em `HistoryEntry` e `BookmarkNode` |
| `composition` | `data-handlers.ts`, `bookmark-handlers.ts` | 5º incremento: marcam as páginas de `history:search` e `bookmarks:list` |
| `ui` | `history/HistoryPage.tsx`, `bookmarks/BookmarkRow.tsx`, `history.css` | 5º incremento: o aviso no lugar do domínio |

Sem canal IPC novo: o campo vai no estado da aba que já é publicado e, no 3º e 5º incrementos, nas respostas de `suggestions:query`, `history:search` e `bookmarks:list`, que já existiam.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou via IPC? | Um campo a mais no estado da aba, que a UI só lê. A página não vê nada. |
| Pede permissão sensível? | Não. |
| Memória/CPU | Nada residente nem periódico. Por aba e por publicação do estado, um `includes('xn--')` no endereço; só um domínio com Punycode passa pelo `URL` e pela decodificação (microssegundos). Tabela de 27 letras no código. O 2º incremento usa o mesmo atalho (`includes('xn--')`): endereço sem Punycode volta igual, sem `URL` nem regex; uma string a mais por aba no estado publicado. Benchmark antes e depois nos PRs. O 3º incremento roda a mesma regra em no máximo 6 sugestões, só quando se digita na barra: endereço ASCII sem `xn--` sai no primeiro teste. Medido no benchmark (§ PR). O 4º incremento só troca a expressão regular que roda uma vez quando se aperta Enter na barra; nada novo em memória nem por aba. O 5º incremento roda a mesma regra nas páginas que a página de histórico (até 100 por vez) e a de favoritos já pedem, só quando são abertas ou buscadas: endereço ASCII sem `xn--` sai no primeiro teste e volta o mesmo objeto. Benchmark sem mudança (no PR). |
| Log | Nenhum. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-03 | Casos da regra | `src/main/domain/lookalike-host/lookalike-host.test.ts` |
| CA-05 | Vetores da RFC 3492 e domínios reais, entradas inválidas | `src/main/domain/lookalike-host/punycode.test.ts` |
| CA-01 a CA-04 | Abre `xn--80ak6aa92e.test`, `www.xn--pple-43d.test` e `apple.test`; axe com o aviso na tela | `tests/e2e/lookalike-host.spec.ts` |
| CA-06, CA-07 | Casos da regra de legibilidade | `src/main/domain/lookalike-host/readable-url.test.ts` |
| CA-08 | Sugestões de histórico, favorito e aba com e sem disfarce; atalho de busca sem regra | `src/main/application/address-suggestions.test.ts` |
| CA-08 | Visita `xn--80ak6aa92e.test` e `apple.test`, digita `entrar`: só a disfarçada avisa; axe na lista | `tests/e2e/lookalike-host.spec.ts` |
| CA-09 | Domínios internacionais e topo em Punycode sem protocolo; o que tem ponto e não é domínio vira busca | `src/main/domain/navigation.test.ts` |
| CA-09 | Digita `münchen.test:porta/`: a aba vai para `https://münchen.test` em vez da busca | `tests/e2e/lookalike-host.spec.ts` |
| CA-10 | Marca de disfarce em entrada de histórico, favorito e pasta; o comum volta o mesmo objeto | `src/main/application/lookalike-warning.test.ts` |
| CA-10 | Visita e favorita `xn--80ak6aa92e.test`, visita `apple.test`; histórico e favoritos: só a falsa avisa; axe nas duas páginas | `tests/e2e/lookalike-host.spec.ts` |
| CA-06, CA-07 | Abre `xn--mnchen-3ya.test` (barra em Unicode, Enter abre o mesmo) e o disfarce (barra em Punycode) | `tests/e2e/lookalike-host.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: Punycode e regra do disfarce
- [x] `application` + `contracts`: `TabState.lookalike`
- [x] `ui`: aviso no lugar do cadeado
- [x] Testes dos critérios de aceite
- [x] Requisitos e TODO
- [x] 2º incremento: nome internacional legível na barra (`readable-url.ts`, `TabState.displayUrl`)
- [x] 3º incremento: aviso nas sugestões da barra (`address-suggestions.ts`, `SuggestionList.tsx`)
- [x] 4º incremento: nome internacional digitado sem protocolo (`navigation.ts`)
- [x] 5º incremento: aviso nas páginas de histórico e de favoritos (`lookalike-warning.ts`)

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Decodificar com `node:url` (`domainToUnicode`) ou à mão? | A. `node:url` injetado por porta; B. RFC 3492 no domínio | B: ~80 linhas puras e testadas contra a RFC, sem porta nova nem dependência |
| 2 | Avisar ou bloquear? | A. Aviso na barra; B. Página de alerta antes de abrir | A: bloquear quebraria sites legítimos e o aviso já tira a confiança do cadeado |

## 11. Homologação

- [ ] No Windows, abrir `https://xn--80ak6aa92e.com` (demonstração pública do golpe) e ver o aviso no lugar do cadeado
- [ ] Favoritar `https://xn--80ak6aa92e.com` e ver o aviso no lugar do domínio nas páginas de histórico e de favoritos
- [ ] Abrir um site com acento (`https://xn--mnchen-3ya.de`) e ver o cadeado normal e `münchen.de` na barra
- [ ] Na demonstração do golpe, a barra continua mostrando `xn--80ak6aa92e.com`
- [ ] Depois de abrir a demonstração, digitar `xn--80` (ou parte do título) na barra: a sugestão mostra "Disfarçado" no lugar do endereço
- [ ] Digitar `münchen.de` (sem `https://`) e apertar Enter: abre o site, não a busca
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e PR (rotina diária de novas funções) |
| 2026-11-29 | 2º incremento: nome internacional legítimo em Unicode na barra (CA-06, CA-07) |
| 2026-11-30 | 3º incremento: aviso de disfarce nas sugestões da barra (CA-08) |
| 2026-12-04 | 4º incremento: nome internacional digitado sem protocolo abre o site (CA-09) |
