# FEAT-076 — Sinal "não venda meus dados" (Global Privacy Control)

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/076-sinal-gpc` |
| **Requisitos** | RF-PRV-23 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 13 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O bloqueador barra o rastreador que ele conhece, mas o próprio site ainda pode vender ou repassar o que sabe do usuário. Em vários lugares a lei obriga o site a parar quando o navegador pede, mas o Glove não pede.

## 2. Objetivo e fora de escopo

**Objetivo:** todo pedido do Glove leva o cabeçalho `Sec-GPC: 1` e a página lê `navigator.globalPrivacyControl === true`, como na [especificação do GPC](https://privacycg.github.io/gpc-spec/). A CCPA (Califórnia) e leis de outros estados americanos tratam esse sinal como pedido válido de "não venda nem compartilhe"; na Europa ele vale como objeção ao tratamento.

**Fora de escopo:**
- `Do Not Track`: está obsoleto, ninguém respeita e é mais um bit de fingerprint.
- Interruptor nas configurações: o sinal não quebra site nenhum (o Brave manda sempre). Fica sem opção (KISS).
- `navigator.globalPrivacyControl` dentro de iframes: o script das abas roda só no documento principal. O cabeçalho vale para todos os pedidos, inclusive os dos iframes.

## 3. Histórias de usuário

- Como **pessoa que compra on-line**, quero que a loja saiba, sem eu clicar em nada, que não autorizo vender meus dados.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma janela normal | A página carrega | O servidor recebe `Sec-GPC: 1` | unitário e E2E |
| CA-02 | A mesma página | O script dela lê `navigator.globalPrivacyControl` | Recebe `true` | E2E |
| CA-03 | Uma janela privada | A página carrega | Recebe o cabeçalho e lê `true` também | E2E |
| CA-04 | Um pedido que já tem `Sec-GPC` | Ele sai | O cabeçalho não é duplicado nem copiado | unitário |

## 5. Comportamento e interface

Sem interface. O cabeçalho é posto no mesmo `onBeforeSendHeaders` do Referer (FEAT-043), em toda sessão endurecida (normal, privada, Tor e a do atualizador). A propriedade vai para o mundo da página pelo script das abas, antes dos scripts do site.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `global-privacy-control.ts` | `withGlobalPrivacyControl`: regra pura |
| `infrastructure` | `electron/session-hardening.ts` | Ouvinte único de `onBeforeSendHeaders`: Referer e GPC |
| `preload` | `page/global-privacy-control.ts`, `page/index.ts` | `navigator.globalPrivacyControl` no mundo da página |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. Vale igual nas janelas privada e Tor |
| Expõe algo novo à página web ou à UI via IPC? | Só a propriedade `globalPrivacyControl`, somente leitura, sem IPC |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Um objeto de cabeçalhos a mais por pedido no processo principal e um `defineProperty` por página. Desprezível; benchmark FEAT-037 |
| Algum dado pode ir para log? Qual? | Nenhum |

O sinal é um bit a mais para fingerprint, mas o mesmo do Brave, do DuckDuckGo e das janelas privadas do Firefox, que também usam o UA do Chrome ou mandam o sinal sempre.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-04 | Acrescenta sem tirar outros cabeçalhos; não duplica em qualquer caixa | `src/main/domain/global-privacy-control.test.ts` |
| CA-01 | O ouvinte da sessão manda o Referer reduzido e o GPC juntos | `src/main/infrastructure/electron/session-hardening.test.ts` |
| CA-01, CA-02, CA-03 | Servidor anota o cabeçalho; a página põe o valor no título | `tests/e2e/global-privacy-control.spec.ts` |

## 9. Tarefas

- [x] `domain`: `withGlobalPrivacyControl` com testes
- [x] `infrastructure`: ouvinte de cabeçalhos
- [x] `preload`: `navigator.globalPrivacyControl`
- [x] E2E dos critérios de aceite
- [x] Requisito RF-PRV-23, README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Mandar também na janela Tor? | Sim · Não | Sim: uma regra só para todas as janelas. A janela Tor do Glove já usa o UA do Chrome, não se passa pelo Tor Browser |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Um site de teste do GPC mostra o sinal ligado
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e testes |
