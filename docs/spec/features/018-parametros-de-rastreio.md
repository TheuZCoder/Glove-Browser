# FEAT-018 — Remoção de parâmetros de rastreamento

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/018-parametros-de-rastreio` |
| **Requisitos** | RF-PRV-09 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 3 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-21 |

## 1. Problema

Links de e-mails, redes sociais e anúncios carregam parâmetros como `utm_source`, `fbclid` e `gclid`. Eles não mudam a página: servem para ligar o clique a uma campanha ou a uma pessoa, e vão parar em logs, analytics e no histórico.

## 2. Objetivo e fora de escopo

**Objetivo:** antes de navegar, o Glove tira esses parâmetros do endereço do documento principal, digitado, clicado ou vindo de um redirecionamento.

**Fora de escopo:**
- Requisições de subrecursos (imagens, scripts, iframes). O bloqueador já cuida dos rastreadores.
- Regras `$removeparam` das listas de filtros.
- Lista editável pelo usuário.
- Desembrulhar links de redirecionamento (`google.com/url?q=...`).

## 3. Histórias de usuário

- Como **usuário**, quero **que o site não saiba de qual e-mail ou anúncio eu vim**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | `https://loja/item?id=7&utm_source=x&fbclid=y` | o usuário digita | o site recebe `?id=7` e a barra mostra o endereço limpo | unitário e E2E |
| CA-02 | uma página | ela navega para um endereço com rastreio (link ou script) | a navegação é trocada pela limpa | unitário e E2E |
| CA-03 | um redirecionamento do servidor | o destino tem rastreio | o Glove segue para o destino limpo | E2E |
| CA-04 | a proteção desligada no site (FEAT-002) ou no geral | o usuário navega | os parâmetros ficam | unitário e E2E |
| CA-05 | parâmetros normais (`id`, `q`, `page`) e o `#` | qualquer navegação | ficam iguais, na mesma ordem | unitário |

## 5. Comportamento e interface

1. `TabManager.load` limpa o endereço antes do HTTPS por padrão (FEAT-011).
2. `will-navigate` e `will-redirect` do documento principal perguntam ao gerenciador; se o endereço muda (rastreio ou HTTPS), a navegação original é cancelada e a limpa começa.
3. A proteção do site é a chave: se o usuário desligou o bloqueador no site porque algo quebrou, os parâmetros também ficam.

**Parâmetros removidos:** `utm_*`, `gclid`, `gclsrc`, `dclid`, `gbraid`, `wbraid`, `msclkid`, `yclid`, `twclid`, `ttclid`, `li_fat_id`, `fbclid`, `igshid`, `igsh`, `mc_eid`, `_hsenc`, `_hsmi`, `__hssc`, `__hstc`, `__hsfp`, `hsCtaTracking`, `mkt_tok`, `vero_id`, `vero_conv`, `oly_anon_id`, `oly_enc_id`, `_openstat`, `rb_clickid`, `s_cid`, `wickedid` (sem diferenciar maiúsculas).

**Interface:** nenhuma. A barra mostra o endereço limpo.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `tracking-params.ts` | lista e `withoutTrackingParams` |
| `application` | `tab-manager.ts`, `blocker-service.ts`, `ports.ts` | limpar em `load` e em `onNavigationRequested` (antes `onInsecureNavigation`); `BlockerService.protects` |
| `infrastructure` | `electron/tab-surface.ts` | `will-navigate` e `will-redirect` usam o evento renomeado |
| `main` | `index.ts` | liga `removesTrackingParams` à proteção do site |

**Por que não `webRequest`:** a sessão só aceita um ouvinte de `onBeforeRequest`, e ele é do bloqueador. Trocar a navegação no gerenciador de abas também mantém a barra de endereço certa.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. A requisição com rastreio é cancelada antes de sair. |
| Grava em disco? Modo privado? | Não. |
| Expõe algo novo via IPC? | Não. |
| Permissão sensível? | Não. |
| Memória/CPU | Uma análise de URL por navegação. |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-05 | limpeza | `src/main/domain/tracking-params.test.ts` |
| CA-01, CA-02, CA-04 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-04 | proteção por site | `src/main/application/blocker-service.test.ts` |
| CA-01 a CA-04 | E2E com servidor que anota o endereço recebido | `tests/e2e/tracking-params.spec.ts` |

## 9. Tarefas

- [x] Lista e limpeza
- [x] Navegação digitada, links e redirecionamentos
- [x] Respeitar a proteção do site
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Opção própria nas configurações | Não por enquanto; segue a proteção do site |
| 2 | Formulário GET com um campo chamado `utm_*` | Também perde o campo; é raro e o efeito é só nesse campo |

## 11. Homologação

- [ ] Link de newsletter real com `utm_*`: a página abre normal e a barra mostra o endereço limpo
- [ ] Link do Facebook com `fbclid` e de anúncio do Google com `gclid`

## Histórico

- 2026-11-21: criada e implementada.
