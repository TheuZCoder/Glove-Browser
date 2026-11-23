# FEAT-027 — Atualização automática desativável

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/027-atualizacao-automatica` |
| **Requisitos** | RF-UPD-03 |
| **Pilar principal** | Segurança, com privacidade e leveza |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | ADR-0005 (zero telemetria), D-10 (opção A) |
| **Autor / data** | Glove · 2026-11-22 |

## 1. Problema

Um navegador desatualizado fica com falhas de segurança do Chromium abertas. Sem atualização automática, o usuário precisa acompanhar os releases sozinho.

## 2. Objetivo e fora de escopo

**Objetivo:** o Glove instalado confere se há versão nova nos releases do GitHub um minuto depois de abrir e a cada 24 horas, baixa em segundo plano e instala ao fechar. Nenhum identificador do usuário é enviado. Um interruptor nas configurações desliga tudo.

**Fora de escopo:**
- Assinatura de código (RF-UPD-02, depende do certificado). Sem ela, o Windows pode avisar na instalação.
- Canal beta e voltar para versão anterior.
- Atualização do `.deb` (o sistema de pacotes cuida dele); o AppImage e o instalador do Windows se atualizam.

## 3. Histórias de usuário

- Como **usuário**, quero **receber correções de segurança sem pensar nisso**.
- Como **usuário preocupado com privacidade**, quero **poder desligar a checagem e saber exatamente o que ela envia**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | o app instalado com a opção ligada (padrão) | o Glove abre | confere um minuto depois e depois a cada 24 h | unitário |
| CA-02 | a opção desligada | o tempo passa | nenhuma requisição é feita e o status mostra "Desligado" | unitário |
| CA-03 | uma versão nova baixada | o tempo passa | não confere mais; instala ao fechar | unitário |
| CA-04 | falha de rede | a checagem roda | status "erro", o log guarda só o tipo do erro, tenta de novo no dia seguinte | unitário |
| CA-05 | o app rodando fora do instalador (dev, testes) | abre as configurações | o status diz que só funciona no Glove instalado e nada é consultado | unitário e E2E |

## 5. Comportamento e interface

1. A checagem usa só o endereço público dos releases (`github.com/TheuZCoder/Glove-Browser`): o feed de releases, o `latest.yml` da plataforma e, se houver versão nova, o instalador. Não há cookie, ID nem dados do usuário; vão só os cabeçalhos normais do `electron-updater`.
2. Pré-lançamentos e versões menores que a atual são ignorados.
3. O módulo `electron-updater` só é carregado no app instalado, e só na primeira checagem, para não pesar na partida.
4. Os timers usam `unref`, então não seguram o processo nem acordam a CPU fora da hora.
5. Preferências versão 11: `autoUpdate`, padrão `true`.

**Interface:** seção "Atualizações" nas configurações, com o interruptor "Atualizar o Glove automaticamente" e o status atual.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `preferences.ts` | preferência v11 |
| `application` | `update-service.ts`, `settings-commands.ts` | agenda e status; `setAutoUpdate` |
| `infrastructure` | `electron/electron-updater.ts` | adaptador do `electron-updater`, carregado sob demanda |
| `contracts` | `settings.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `autoUpdate`, `updateStatus`, canal `settings:set-auto-update` |
| `main` | `index.ts` | ligar o serviço ao estado e às preferências |
| `ui` | `SettingsPage.tsx`, `pt-BR.ts` | interruptor e status |

`package.json` ganha `build.publish` (GitHub, release como rascunho), que gera o `app-update.yml` dentro do pacote.

## 7. Privacidade e segurança

- Registrado na ADR-0005 como requisição documentada, desativável.
- O `electron-updater` confere o hash SHA-512 do `latest.yml` antes de instalar.
- O log do updater fica desligado; erros guardam só o nome do erro, sem URL.

## 8. Definição de pronto

- [x] Testes unitários dos critérios
- [x] E2E do interruptor e do status fora do instalador
- [x] Lint, typecheck e build limpos
- [x] ADR-0005 e D-10 atualizadas
