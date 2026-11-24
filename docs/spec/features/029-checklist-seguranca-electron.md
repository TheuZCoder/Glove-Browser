# FEAT-029 — Checklist de segurança do Electron revisado

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/029-checklist-seguranca-electron` |
| **Requisitos** | RNF-SEG-09 (e RNF-SEG-03, RNF-SEG-07) |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | ADR-0013 (a revisão), ADR-0008 (IPC) |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

O RNF-SEG-09 pede que cada item do checklist oficial do Electron seja atendido ou justificado. Até aqui, os itens estavam espalhados em várias features, sem uma revisão única.

## 2. Objetivo e fora de escopo

**Objetivo:** revisar os 20 itens do checklist no ADR-0013 e corrigir o que faltava:
- IPC aceita só o quadro principal da UI;
- pedidos de Bluetooth recusados (o Electron escolhia o primeiro aparelho sozinho);
- `setDevicePermissionHandler` nega USB, HID e serial;
- sai o menu padrão do Electron (DevTools e recarregar a UI);
- Electron 45.3.3 → 45.4.1.

**Fora de escopo:** diálogo para Bluetooth, USB, HID e serial; `app.enableSandbox()` (justificado no ADR-0013, item 4).

## 3. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | um iframe dentro da janela da UI | chama um canal IPC | recebe `UNAUTHORIZED_SENDER` e nada é executado | unitário |
| CA-02 | um quadro que já saiu da página | chama um canal IPC | recebe `UNAUTHORIZED_SENDER` | unitário |
| CA-03 | o Glove sem o menu padrão | o usuário usa os atalhos | todos continuam funcionando | E2E (suíte toda) |
| CA-04 | os 20 itens do checklist | alguém revisa | cada um aponta onde é garantido ou por que não se aplica | revisão (ADR-0013) |

## 4. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `ipc` | `router.ts` | `isMainFrame`; `isTrustedSender` recebe o quadro |
| `infrastructure` | `electron/app-hardening.ts`, `electron/session-hardening.ts` | Bluetooth, menu, aparelhos |
| `main` | `index.ts` | o remetente precisa ser o quadro principal da janela |

## 5. Definição de pronto

- [x] Testes unitários do IPC
- [x] E2E completo com o Electron 45.4.1 e sem o menu padrão
- [x] ADR-0013
- [x] Lint, typecheck, Prettier e build limpos
