# FEAT-011 — HTTPS por padrão

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/011-https-por-padrao` |
| **Requisitos** | RF-PRV-06 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Endereços `http://` (digitados, de links ou de redirecionamentos) abrem sem criptografia, mesmo quando o site tem HTTPS. Quem está na mesma rede pode ver e alterar a página.

## 2. Objetivo e fora de escopo

**Objetivo:** toda navegação para HTTP de um site público tenta HTTPS primeiro. Se o site não tiver HTTPS, o Glove avisa e só abre em HTTP se o usuário confirmar, por site.

**Fora de escopo:**
- Guardar a confirmação entre execuções. Ela vale enquanto o Glove estiver aberto (decisão 2).
- Subquadros (iframes) e recursos da página. Conteúdo misto já é bloqueado pelo Chromium (`allowRunningInsecureContent: false`).
- Voltar/avançar para uma entrada HTTP do histórico. Ela abre como foi aberta.
- Formulário com POST para HTTP: vira um GET em HTTPS e perde os dados enviados. É raro e o aviso cobre o caso.
- Lista de sites com HSTS pré-carregado além da que o Chromium já tem.

## 3. Histórias de usuário

- Como **usuário**, quero **que o Glove use conexão segura sempre que o site permitir** sem eu ter que digitar `https://`.
- Como **usuário de um site antigo**, quero **conseguir abri-lo mesmo sem HTTPS**, sabendo do risco.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um endereço `http://` de site público | o usuário navega | o Glove abre `https://` com o mesmo caminho e porta | unitário e E2E |
| CA-02 | o site não responde em HTTPS | a tentativa falha | aparece "Este site não oferece conexão segura" com o endereço HTTP, o risco, "Tentar de novo com HTTPS" e "Continuar em HTTP (não seguro)" | unitário e E2E |
| CA-03 | o aviso | o usuário escolhe continuar | a página abre em HTTP | unitário e E2E |
| CA-04 | um host confirmado | o usuário abre outra página dele em HTTP | abre sem aviso; outros hosts continuam passando pelo HTTPS | unitário e E2E |
| CA-05 | uma página | um link, script ou redirecionamento leva a HTTP | a navegação passa pelo HTTPS primeiro | unitário e E2E (link) |
| CA-06 | `localhost`, IP, nome sem ponto ou domínio local (`.local`, `.test`, `.lan`, `.internal`, `.home.arpa`...) | o usuário navega em HTTP | abre em HTTP direto, sem aviso | unitário |
| CA-07 | uma janela privada | o usuário confirma HTTP num site | a confirmação vale só para janelas privadas e some quando a última fecha | revisão de código |

## 5. Comportamento e interface

**Fluxo principal**
1. Antes de navegar, o gerenciador de abas troca `http://` por `https://` quando o host é público e não foi confirmado.
2. Links, scripts e redirecionamentos para HTTP são cancelados no adaptador e refeitos pelo gerenciador, que aplica a mesma regra.
3. Se o carregamento do endereço trocado falhar, a página de erro vira o aviso de HTTPS indisponível.
4. "Continuar em HTTP" guarda o host na memória (normal e privada separadas) e abre o endereço HTTP.

**Estados de erro**
| Situação | O que o usuário vê | Log |
|---|---|---|
| HTTPS indisponível (conexão recusada, erro de TLS ou de certificado) | aviso com as duas opções | nada |
| Falha também em HTTP | a página de erro comum | nada |

**Acessibilidade:** o aviso é `role="alert"`, com título, texto e os dois botões na ordem de Tab (o seguro primeiro).

**Textos:** `t.pageError.httpsUnavailable*`, `retryHttps`, `continueInsecure`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `https-first.ts` | `httpsUpgradeOf`, `isExemptFromHttpsUpgrade`, `HttpExceptions` |
| `application` | `tab-manager.ts`, `ports.ts` | troca antes de carregar, `onInsecureNavigation`, erro com `insecureUrl`, `continueInsecure` |
| `infrastructure` | `electron/tab-surface.ts` | `will-navigate` e `will-redirect` (só quadro principal) consultam o gerenciador |
| `main` | `index.ts` | uma lista de hosts para janelas normais e outra para privadas |
| `contracts` + preload | `browser-state.ts` (`TabLoadError.insecureUrl`), canais | canal `tabs:continue-insecure` |
| `ui` | `page-error/PageError.tsx`, `App.tsx`, `styles.css` | aviso |

### Contratos IPC

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:continue-insecure` | nenhuma | `Result<void>` |

O canal não recebe endereço: o principal só abre o `insecureUrl` do erro que ele mesmo mostrou na aba ativa.

**Por que não o "HTTPS-First" do Chromium:** ele mora na camada `chrome/`, que o Electron não inclui. E o `webRequest.onBeforeRequest` da sessão já é do bloqueador (um ouvinte por sessão).

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. A tentativa em HTTPS substitui a requisição em HTTP; nada novo sai. |
| Grava em disco? Modo privado? | Não grava. Os hosts confirmados ficam na memória; os das janelas privadas somem quando a última fecha. |
| Expõe algo novo via IPC? | `tabs:continue-insecure`, sem entrada; só age se a aba ativa mostra o aviso. |
| Permissão sensível? | Não. |
| Memória/CPU | Desprezível. Sites sem HTTPS levam o tempo de uma tentativa a mais. |
| Log | Nada. |

**Riscos aceitos:** porta fora do padrão é mantida (`http://site:8080` tenta `https://site:8080`, que costuma falhar e cai no aviso); domínios locais como `.local` e `.test` ficam em HTTP sem aviso.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-06 | regra | `src/main/domain/https-first.test.ts` |
| CA-01 a CA-05 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-05 | E2E (site "público" mapeado para o servidor local, que só fala HTTP) | `tests/e2e/https-first.spec.ts` |

**Não testado:** redirecionamento real de servidor para HTTP (só unitário), sites públicos de verdade.

## 9. Tarefas

- [x] Regras (domínio)
- [x] Gerenciador de abas e adaptador
- [x] Aviso na página de erro e canal IPC
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Confirmação por host ou por domínio registrável | Por host, como o Chrome: confirmar `antigo.site.com` não libera `www.site.com` |
| 2 | Lembrar a confirmação depois de fechar o Glove | Não. Vale até fechar o Glove; mais seguro e sem dado novo em disco. Pode virar opção depois |
| 3 | Quais hosts ficam fora | IP, `localhost`, nome sem ponto e sufixos reservados ou de rede local (RFC 2606/6761, `.lan`, `.internal`, `.home.arpa`) |

## 11. Homologação

- [ ] Um site real só HTTP (ex.: `http://neverssl.com`) mostra o aviso e abre depois de confirmar
- [ ] Um site com HTTPS digitado com `http://` abre em HTTPS sem aviso
- [ ] Testado em: Windows · Linux

## Histórico

- 2026-11-17: criada e implementada.
