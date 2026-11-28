# FEAT-100 — Aviso de endereço disfarçado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/100-endereco-disfarcado` |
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
- Mostrar na barra o nome em Unicode dos domínios internacionais legítimos (hoje aparecem em Punycode).
- Aviso também nas sugestões da barra, no histórico e nos favoritos.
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

## 5. Comportamento e interface

**Fluxo principal**
1. O processo principal publica o estado da aba; para um endereço com `xn--` (ou fora do ASCII), a regra decodifica os rótulos e decide.
2. A UI recebe `lookalike: { shown, looksLike } | null` e, quando há disfarce, mostra o aviso no lugar do cadeado.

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
| `application` | `tab-record.ts` | `tabStateOf` preenche `lookalike` (nulo na nova guia) |
| `contracts` | `browser-state.ts` | Tipo `LookalikeHost` e campo `TabState.lookalike` |
| `ui` | `toolbar/LookalikeWarning.tsx`, `AddressBar.tsx`, `toolbar.css` | Mostrar o aviso |

Sem canal IPC novo: o campo vai no estado da aba que já é publicado.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Faz requisição de rede? | Não. |
| Grava algo em disco? | Não. |
| Expõe algo novo à página ou via IPC? | Um campo a mais no estado da aba, que a UI só lê. A página não vê nada. |
| Pede permissão sensível? | Não. |
| Memória/CPU | Nada residente nem periódico. Por aba e por publicação do estado, um `includes('xn--')` no endereço; só um domínio com Punycode passa pelo `URL` e pela decodificação (microssegundos). Tabela de 27 letras no código. Benchmark antes e depois no PR. |
| Log | Nenhum. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-02, CA-03 | Casos da regra | `src/main/domain/lookalike-host/lookalike-host.test.ts` |
| CA-05 | Vetores da RFC 3492 e domínios reais, entradas inválidas | `src/main/domain/lookalike-host/punycode.test.ts` |
| CA-01 a CA-04 | Abre `xn--80ak6aa92e.test`, `www.xn--pple-43d.test` e `apple.test`; axe com o aviso na tela | `tests/e2e/lookalike-host.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`: Punycode e regra do disfarce
- [x] `application` + `contracts`: `TabState.lookalike`
- [x] `ui`: aviso no lugar do cadeado
- [x] Testes dos critérios de aceite
- [x] Requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Decodificar com `node:url` (`domainToUnicode`) ou à mão? | A. `node:url` injetado por porta; B. RFC 3492 no domínio | B: ~80 linhas puras e testadas contra a RFC, sem porta nova nem dependência |
| 2 | Avisar ou bloquear? | A. Aviso na barra; B. Página de alerta antes de abrir | A: bloquear quebraria sites legítimos e o aviso já tira a confiança do cadeado |

## 11. Homologação

- [ ] No Windows, abrir `https://xn--80ak6aa92e.com` (demonstração pública do golpe) e ver o aviso no lugar do cadeado
- [ ] Abrir um site com acento (`https://xn--mnchen-3ya.de`) e ver o cadeado normal
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e PR (rotina diária de novas funções) |
