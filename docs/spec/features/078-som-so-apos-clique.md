# FEAT-078 — Som só depois de um clique na página

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/078-som-so-apos-clique` |
| **Requisitos** | RF-RES-12 (novo) |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 13 |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O Electron deixa toda página tocar som sozinha (`autoplayPolicy: 'no-user-gesture-required'`). Um site de notícias abre e já começa um vídeo com som. O Chrome barra isso, mas o Glove deixa: o vídeo toca sem o usuário pedir e gasta CPU para decodificar, rede para baixar e bateria.

## 2. Objetivo e fora de escopo

**Objetivo:** vídeo, áudio e `AudioContext` com som só começam depois que o usuário clica ou tecla na página (`autoplayPolicy: 'document-user-activation-required'`). Vídeo sem som (as prévias mudas) toca como no Chrome.

**Fora de escopo:**
- Bloquear também o vídeo mudo: quebra prévias e fundos animados de muitos sites. Fica para uma opção, se pedirem.
- Índice de engajamento (MEI) do Chrome, que libera sozinho os sites mais visitados: exigiria guardar o que o usuário vê. Contraria o pilar de privacidade.
- Exceção por site: YAGNI.

## 3. Histórias de usuário

- Como **pessoa que abre muitos links**, quero que nenhuma página comece a falar sozinha.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Uma página que tenta tocar som ao abrir | Ela carrega | O som não começa (`AudioContext` fica `suspended`) | unitário e E2E |
| CA-02 | A mesma página | O usuário clica nela e ela pede para tocar | O som começa (`running`) | E2E |
| CA-03 | Um link aberto dentro da página (SPA, como o YouTube) | O usuário já clicou na página | O vídeo toca com som, sem outro clique | manual |

## 5. Comportamento e interface

Sem interface nova. A página que pede som sem gesto recebe a recusa do próprio Chromium (`play()` rejeita com `NotAllowedError`). Os sites de vídeo já tratam isso: mostram o botão de play ou começam mudos.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `infrastructure` | `electron/web-preferences.ts` | `autoplayPolicy` em toda aba, inclusive pop-ups |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não; corta pedidos de mídia que tocariam sozinhos |
| Grava algo em disco? Como se comporta no modo privado? | Não grava. Igual em todas as janelas |
| Expõe algo novo à página web ou à UI via IPC? | Não |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Zero de custo fixo (é uma regra do Chromium). Ganha CPU e rede na página que tocaria vídeo com som sozinha, que fica parada até o clique |
| Algum dado pode ir para log? Qual? | Nenhum |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 | `tabWebPreferences` tem a regra | `src/main/infrastructure/electron/web-preferences.test.ts` |
| CA-01, CA-02 | `AudioContext` fica `suspended` ao abrir e vai a `running` depois do clique. Sem a regra, o teste falha (o som começa sozinho) | `tests/e2e/autoplay.spec.ts` |

## 9. Tarefas

- [x] `autoplayPolicy` nas abas
- [x] Testes
- [x] Requisito RF-RES-12, README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Barrar também o vídeo mudo? | Sim · Não | Não: o Chromium não separa só o mudo, e barrar tudo quebra prévias. O ganho grande está no vídeo com som, que é o que incomoda |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] YouTube: abrir um link de vídeo direto (não toca com som sozinho) e clicar num vídeo dentro do site (toca)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e testes |
