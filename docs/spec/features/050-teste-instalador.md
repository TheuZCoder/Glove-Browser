# FEAT-050 — Teste rápido do instalador

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/050-teste-instalador` |
| **Requisitos** | RNF-QUA, FEAT-026 (instaladores), RF-RES-06 |
| **Pilar principal** | Confiabilidade |
| **Fase do TODO** | Fase 7 |
| **ADRs relacionados** | ADR-0009 (testes E2E) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

A suíte E2E abre o build de desenvolvimento (`out/`) com o Electron do `node_modules`. O que o usuário recebe é outro: o pacote do electron-builder, com `app.asar`, fusíveis ligados, listas de filtros e tor em `resources/`. Um erro só do pacote (um arquivo fora do `asar`, um recurso esquecido, um fusível que quebra a partida) passaria por todos os testes.

## 2. Objetivo e fora de escopo

**Objetivo:** `npm run smoke` abre o Glove empacotado e confere o básico em segundos.

**Fora de escopo:**
- Rodar o instalador NSIS ou instalar o `.deb`. O teste usa a pasta que o electron-builder monta antes de empacotar (`release/*-unpacked`), que é o que o instalador copia. Para testar um Glove instalado, aponte `GLOVE_SMOKE_APP` para o executável.
- Abrir uma janela Tor: precisa de rede até a rede Tor.
- Assinatura de código (aguarda certificado).

## 3. Histórias de usuário

- Como **mantenedor**, quero **saber em segundos se o instalador que acabei de gerar abre** antes de publicar.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O pacote em `release/*-unpacked` | `npm run smoke` | O pacote tem `app.asar` e as listas de filtros; se o tor foi baixado, o executável dele está lá | smoke |
| CA-02 | O mesmo | O Glove abre com um perfil novo | A interface abre, a proteção fica pronta com as listas embutidas, e uma página local carrega na aba | smoke |
| CA-03 | O mesmo | A última janela fecha | O processo sai com código 0 | smoke |
| CA-04 | Sem pacote | `npm run smoke` | Os testes são pulados, com o motivo | smoke |

Conferido também ao contrário: sem a pasta `filters` no pacote, CA-01 e CA-02 falham.

## 5. Comportamento e interface

Nada muda no Glove. O pacote tem os fusíveis do Electron ligados (sem `--inspect` e sem `ELECTRON_RUN_AS_NODE`), então o `_electron` do Playwright não consegue abri-lo. O teste abre o executável com `--remote-debugging-port` e fala com ele pelo CDP (`chromium.connectOverCDP`).

Uso:

```bash
npm run dist:win      # ou dist:linux; ou só a pasta: npx electron-builder --dir
npm run smoke         # no Linux sem tela: xvfb-run -a npm run smoke
```

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `tests/smoke` | `installer.spec.ts` (novo) | CA-01 a CA-04 |
| raiz | `playwright.smoke.config.ts` (novo), `package.json` (`smoke`), `tsconfig.node.json`, `README.md` | Configuração e comando |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. A página vem de um servidor local, e todo outro nome falha (`--host-resolver-rules`). |
| Grava algo em disco? | Só um perfil descartável, apagado no fim. |
| Expõe algo novo à página web ou à UI via IPC? | Não. |
| Impacto esperado de memória/CPU | Nenhum no Glove. |

## 8. Plano de testes

| Critério | Arquivo |
|---|---|
| CA-01 a CA-04 | `tests/smoke/installer.spec.ts` |

Rodado no Linux com `npx electron-builder --linux dir` (sem o tor, que não baixa nesta rede): 2 de 2 em 1,2 s.

## 9. Tarefas

- [x] Spec
- [x] Teste e comando
- [x] README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Como abrir o pacote | `_electron` do Playwright · CDP | CDP: os fusíveis bloqueiam o `--inspect` que o `_electron` usa, e desligá-los só para o teste testaria outro pacote |
| 2 | Rodar dentro do `dist:*` | Sempre · À parte | À parte, por enquanto: um problema da máquina (sem tela, por exemplo) não impede gerar o instalador |

## 11. Homologação

- [ ] Rodado no Windows depois de `npm run dist:win`
- [ ] Rodado no Linux com o tor baixado
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação |
