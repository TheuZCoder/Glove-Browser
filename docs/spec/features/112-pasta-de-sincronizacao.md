# FEAT-112 — Pasta de sincronização

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/112-pasta-de-sincronizacao` |
| **Requisitos** | RF-DAT-11 (novo) |
| **Pilar principal** | Privacidade e dados |
| **Fase do TODO** | Fase 19 (item 8 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md), etapa 2) |
| **ADRs relacionados** | [ADR-0020](../../adr/0020-sincronizacao-por-arquivo-cifrado.md) |
| **Autor / data** | Glove · 2026-11-29 |

## 1. O que é

Em **Configurações › Geral › Pasta de sincronização**, o usuário digita uma senha e escolhe uma pasta que ele já sincroniza com o outro computador (Syncthing, OneDrive, Google Drive, pendrive). O Glove grava nela o arquivo `glove-sync.glove`, o mesmo formato cifrado do backup (FEAT-111), e junta o que vier do outro lado.

Nenhum servidor do Glove e nenhuma conta. Quem leva o arquivo de um computador ao outro é o programa que o usuário já usa.

## 2. Quando o Glove olha a pasta

- 10 s depois de abrir, para não disputar CPU com a primeira página.
- Quando uma janela ganha foco, no máximo a cada 30 s.
- Quando uma janela perde foco.
- No botão "Sincronizar agora".

O Glove não vigia a pasta e não acorda sozinho. Se o arquivo não mudou (data de modificação) e nada mudou aqui, ele não decifra nem grava nada.

## 3. Como junta

- **Favoritos, item por item:** junção de três lados, com a última sincronização como base.
  - Fica o que os dois lados têm, e o que um lado criou depois da última vez.
  - Sai o que um lado apagou.
  - Cada item é reconhecido pelo caminho de pastas e pelo endereço. Renomear uma pasta é apagar a antiga e criar a nova.
  - A ordem dentro das pastas não é sincronizada.
- **Configurações e regras pessoais, inteiras:**
  - Valem as do arquivo quando só o outro computador mudou desde a última vez, e na primeira vez que um computador entra numa pasta que já tem o arquivo.
  - Se os dois mudaram no meio-tempo, vale a deste computador, que está em uso, e ela vai para o arquivo.
  - Algumas configurações valem só depois de reiniciar, como ao mudá-las à mão.

## 4. A senha e a chave

- A senha é a mesma nos dois computadores. Ao entrar numa pasta que já tem o arquivo, ela tem de abri-lo; senão a pasta não é ligada.
- A chave derivada (scrypt) fica guardada fechada pelo cofre de senhas do sistema (DPAPI no Windows, Keychain no macOS, chaveiro do Linux). Assim o Glove não pede a senha a cada vez, e não roda o scrypt a cada gravação.
- **No Linux sem chaveiro** (o cofre "basic_text"), a sincronização não liga: a chave ficaria praticamente aberta no disco.
- Se o arquivo da pasta for recriado com outra senha, o Glove avisa e não mexe em nada até o usuário escolher a pasta de novo.
- O estado (pasta, chave fechada e base da junção) fica em `sync.json`, no perfil. "Parar de sincronizar" apaga esse arquivo e deixa o da pasta.

## 5. Critérios de aceite

- **CA-01** — Ligar numa pasta vazia grava `glove-sync.glove` cifrado, sem os favoritos em texto.
- **CA-02** — Outro computador que liga a mesma pasta com a mesma senha recebe os favoritos e as configurações do primeiro, e os dele entram no arquivo.
- **CA-03** — Um favorito apagado num computador sai do outro na próxima sincronização.
- **CA-04** — "Parar de sincronizar" desliga a pasta sem apagar o arquivo dela.
- **CA-05** — Senha diferente da do arquivo não liga a pasta.
- **CA-06** — Configuração mudada só de um lado vai para o outro; mudada dos dois, vale a deste computador.
- **CA-07** — Sem mudança dos dois lados, a sincronização não decifra nada.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Junção de três lados dos favoritos | `src/main/domain/sync/bookmark-merge.test.ts` |
| Unitário | CA-02, CA-03, CA-05 a CA-07 | `src/main/application/sync-folder.test.ts` |
| E2E | CA-01 a CA-05, com dois perfis e uma pasta | `tests/e2e/sync-folder.spec.ts` |

## 11. Homologação

- [ ] Dois computadores com o Windows e uma pasta do OneDrive ou do Syncthing: favoritos e exceções vão e voltam
- [ ] Apagar um favorito num computador e ver sumir no outro
- [ ] Reiniciar o Windows: a sincronização continua sem pedir a senha (DPAPI)
- **Homologado por / data:**
