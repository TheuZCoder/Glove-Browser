# FEAT-068 — Link aberto pelo Windows nunca vira opção da linha de comando

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/068-link-windows-sem-opcoes` |
| **Requisitos** | RNF-SEG-05, RNF-SEG-09 · FEAT-058 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 11 |
| **ADRs relacionados** | ADR-0013 |
| **Autor / data** | Glove · 2026-11-27 |

## 1. Problema

O instalador registra o Glove para abrir links com `"glove.exe" "%1"` (FEAT-058). Se outro programa passar um link com aspas e espaços, o que vem depois vira mais argumentos, e o Chromium os lê como opções. Medido no E2E: com `glove url --disable-web-security`, a opção vale (`app.commandLine.hasSwitch` devolve `true`). Um link montado assim poderia desligar proteções do navegador. O Chrome se protege do mesmo jeito, com uma marca antes do link.

## 2. Objetivo e fora de escopo

- **Objetivo:** tudo o que vem do link chega depois de `--`, que encerra as opções do Chromium.
- **Fora de escopo:** Linux (`.desktop` gerado pelo electron-builder com `%U`) e macOS (`open-url`, sem linha de comando). O Linux fica para conferir quando o AppImage puder ser gerado (precisa do tor).

## 3. Histórias de usuário

- Como usuário, quero clicar num link no e-mail sem que ele mude como o meu navegador funciona.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | O instalador do Windows | Registra o Glove para links | O comando é `"glove.exe" -- "%1"` | unitário (`config/windows-installer.test.ts`) |
| CA-02 | Glove aberto com `-- <link> --disable-web-security` | Abre | O link abre em quarentena e a opção não vale | E2E (`external-links.spec.ts`) |
| CA-03 | Argumentos com `--` | `externalLinkOf` | Acha o link; o que começa com `-` nunca vira link | unitário |

## 5. Comportamento e interface

Nada muda para o usuário: o link abre como antes.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `build` | `installer.nsh` | `-- "%1"` |
| testes | `config/windows-installer.test.ts`, `external-link.test.ts`, `external-links.spec.ts` | CA-01 a CA-03 |

Conferido que o CA-02 falha sem o `--`.

## 7. Privacidade, segurança e recursos

Fecha uma forma de um link mudar opções do Chromium. Sem efeito em memória ou CPU.

## 8. Plano de testes

Unitário e E2E acima. No Windows, reinstalar e abrir um link de outro programa.

## 9. Tarefas

- [x] Spec
- [x] `installer.nsh` e testes

## 10. Decisões e perguntas em aberto

- Instalações antigas só passam a usar o `--` depois de reinstalar ou atualizar (o instalador regrava a chave).

## 11. Homologação

- [ ] No Windows, depois de instalar, um link de outro aplicativo abre no Glove

## Histórico

- 2026-11-27: criada (Fase 11, item 5).
