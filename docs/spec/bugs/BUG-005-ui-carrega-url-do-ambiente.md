# BUG-005 — A UI do app instalado carrega o endereço de uma variável de ambiente

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/004-ui-carrega-url-do-ambiente` (PR #108; renumerado para BUG-005 porque o BUG-004 do YouTube entrou ao mesmo tempo) |
| **Gravidade** | Média (segurança) |
| **Requisito/feature afetado** | RNF-SEG-06 · RNF-SEG-09 (ADR-0013) · FEAT-025 |
| **Versão onde ocorre** | develop até `6fc5254` |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Como reproduzir

1. Instale o Glove (app empacotado).
2. Abra-o com a variável `ELECTRON_RENDERER_URL=https://qualquer.site/` (por um atalho, um script ou outro programa que abre o Glove).

Achado na auditoria de segurança da Fase 11.

## 2. Comportamento esperado × observado

- **Esperado:** a janela da interface carrega sempre `glove://ui/index.html`, do próprio pacote.
- **Observado:** a janela carrega o endereço da variável. Essa página recebe o preload da UI (`window.glove`) e passa no filtro de remetente do IPC, porque é o quadro principal da janela da UI. Ela pode mudar configurações, abrir janelas, exportar favoritos etc.

## 3. Causa raiz

`createMainWindow` usava `process.env.ELECTRON_RENDERER_URL` sempre que a variável existia. Ela é do electron-vite e só faz sentido no `npm run dev`, mas nada impedia o uso no app empacotado. Os fuses já fecham o mesmo tipo de entrada para o `NODE_OPTIONS` e o `--inspect`; esta ficou de fora.

## 4. Correção

- `uiStartUrl` em `src/main/infrastructure/electron/ui-files.ts` (função pura): no app empacotado, sempre `UI_URL`. Fora dele, aceita só `http://` em `127.0.0.1`, `localhost` ou `[::1]` (o servidor do Vite); qualquer outro valor cai na UI embutida.
- `main-window.ts` usa essa função. `index.ts` não lê mais a variável.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| `uiStartUrl (BUG-005)`: empacotado ignora a variável; no desenvolvimento só o servidor local | `src/main/infrastructure/electron/ui-files.test.ts` | Sim (a função não existia; a regra estava inline) |

## 6. Impacto em privacidade, segurança e recursos

Fecha uma forma de dar a uma página da web os poderes da UI. Sem efeito em memória, CPU ou rede. O `npm run dev` continua igual.

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [ ] Teste de regressão incluído na CI
- **Homologado por / data:**
