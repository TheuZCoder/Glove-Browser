# FEAT-060 — Modo cofre por site

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/060-modo-cofre` |
| **Requisitos** | RF-PRV-21 (novo), RF-PRV-01, RF-DAT-01 |
| **Pilar principal** | Privacidade e segurança |
| **Fase do TODO** | Fase 8 (ideia 10 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Banco, saúde e governo carregam scripts de terceiros (análise, chat, anúncios) na mesma página onde aparecem saldo e documentos. Um programa que grava a tela também vê tudo, e o histórico guarda o caminho.

## 2. Objetivo e fora de escopo

**Objetivo:** o usuário põe um site em **modo cofre** pelo painel de proteção. Enquanto a aba é desse site:
- a página não fala com **nenhum outro site** (subdomínios do próprio site passam; sair da página navegando passa);
- a janela fica **fora das capturas de tela** de outros programas (`setContentProtection`, Windows e macOS);
- nada vai para o **histórico**, e a aba suspensa **não guarda cópia** (FEAT-052).

A barra mostra "Cofre"; o aviso e o painel tiram o site do cofre. A lista fica em Configurações > Privacidade.

**Fora de escopo:**
- Desligar o JIT por site: as opções do V8 valem para o processo todo no Electron.
- Apagar os dados do site ao fechar a aba: tiraria o login; fica para depois, se for pedido.
- Esconder sugestões da barra: sem histórico do site, ele já não aparece nelas.
- Proteção de captura no Linux: X11 e Wayland não oferecem.

## 3. Histórias de usuário

- Como **quem acessa o banco pelo navegador**, quero **que a página do banco fique isolada** para **que scripts de outros sites e gravadores de tela não vejam o que está nela**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Site em cofre | A página pede um script de outro site | O pedido é cancelado; os do próprio site passam | unitário · E2E |
| CA-02 | Aba ativa de um site em cofre | Outro programa captura a tela (Windows/macOS) | A janela não aparece; ao trocar para outra aba, volta a aparecer | E2E (Windows/macOS) |
| CA-03 | Site em cofre | O usuário visita páginas dele, e a aba é suspensa | Nada entra no histórico e a aba não guarda cópia | unitário · E2E |
| CA-04 | Site em cofre | O usuário clica em "Cofre" ou desliga no painel | O site sai do cofre e a página recarrega com tudo | E2E |
| CA-05 | Lista nas configurações | O usuário clica em "Tirar" | O site sai do cofre | manual |

## 5. Comportamento e interface

**Fluxo principal**
1. Ligar (`blocker:toggle-vault`) grava o site em `vaultSites` (preferências v18) e recarrega a aba.
2. Com algum site no cofre, o `RequestGate` de cada sessão examina os pedidos: se a página do conteúdo é de um site em cofre e o pedido é de outro site (exceto navegar a página), cancela.
3. A cada mudança de abas, a janela liga ou desliga `setContentProtection` conforme o site da aba ativa.
4. O histórico das janelas normais ignora endereços de sites em cofre; a suspensão não tira cópia deles.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| O site depende de outro domínio (CDN, login) | A página quebra em parte; o aviso "Cofre" está na barra para sair | Nada |

**Acessibilidade:** interruptor "Modo cofre neste site" no painel; aviso "Este site está em modo cofre. Sair do modo cofre"; lista "Sites em modo cofre".

**Textos:** `pt-BR/insights.ts` (`vault`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `page-status.ts` (`vault`), `settings.ts`, canais `blocker:toggle-vault` e `settings:remove-vault-site` | Estado e comandos |
| `domain` | `vault/vault.ts`, `preferences.ts` (v18) | O que o cofre corta |
| `application` | `tab-record.ts`, `tab-loader.ts`, `tab-manager-options.ts` | Aviso e cópia da aba suspensa |
| `infrastructure` | `electron/request-gate.ts` (`setVault`) | Cancelar pedidos |
| `composition` | `vault.ts`, `tab-manager-factory.ts`, `browsing-sessions.ts`, `index.ts` | Sessões, janela e histórico |
| `ui` | `ProtectionPanel.tsx`, `PageStatusChips.tsx`, `PreferenceSections.tsx` | Interruptor, aviso e lista |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só a lista de sites, nas preferências. Vale em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | À UI, dois comandos. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Sem site no cofre, nada roda. Com algum, uma leitura do endereço do conteúdo e do site por pedido; páginas em cofre carregam menos. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | Regras | `src/main/domain/vault/vault.test.ts` |
| CA-01 | Portão | `src/main/infrastructure/electron/request-gate.test.ts` |
| CA-03 | Cópia | `src/main/application/tab-manager.fossil.test.ts` |
| CA-01 a CA-04 | Banco com script de terceiro | `tests/e2e/vault.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `infrastructure`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-21 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | O que é "terceiro" | Outro host · Outro domínio registrável | Outro domínio registrável: `static.banco.com` é do banco |
| 2 | Captura de tela por janela ou por aba | Janela · Aba | Janela, enquanto a aba ativa é do cofre: é o que o sistema oferece |
| 3 | Apagar dados ao fechar | Sim · Não · Opção | Não nesta versão |

## 11. Homologação

- [ ] No Windows, uma captura de tela (Win+Shift+S, OBS) não mostra a janela com o banco ativo
- [ ] Bancos reais testados no cofre (quais quebram por depender de outro domínio)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
