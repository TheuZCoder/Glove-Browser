# FEAT-040 — DNS sobre HTTPS opcional

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/040-dns-sobre-https` |
| **Requisitos** | RF-PRV-12 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 5 |
| **ADRs relacionados** | ADR-0005 (nova linha), ADR-0006 (proxy e Tor) |
| **Autor / data** | Glove · 2026-11-24 |

## 1. Problema

Antes de abrir um site, o navegador pergunta o endereço dele ao DNS. Sem criptografia, a rede local e o provedor de internet veem cada site que a pessoa abre, mesmo com HTTPS.

## 2. Objetivo e fora de escopo

**Objetivo:** em Configurações → DNS seguro, escolher entre:
- **DNS do sistema** (padrão): o que o Electron já faz sem configuração, com DoH desligado. Nenhum terceiro novo. O modo `automatic` do Chromium não serve: o teste de privacidade (FEAT-039) mostrou que ele troca sozinho o DNS do sistema 8.8.8.8 por `https://dns.google/dns-query`, uma requisição fora do ADR-0005.
- **Quad9, Mullvad ou Cloudflare:** todo nome vai só para aquele servidor, por HTTPS, sem cair para o DNS comum.
- **Outro servidor:** um endereço `https://` digitado pela pessoa, com o mesmo rigor.

A escolha vale na hora, para todas as janelas, e fica salva.

**Fora de escopo:**
- Ligar um provedor por padrão: isso mandaria o nome de cada site a um terceiro sem a pessoa pedir (decisão do Matheus, 2026-11-24).
- DNS sobre TLS (porta 853), DNSCrypt e listas de bloqueio por DNS.
- Janelas com proxy ou Tor: nelas o proxy resolve os nomes (ADR-0006), e o DoH não entra.

## 3. Histórias de usuário

- Como **pessoa numa rede pública**, quero **esconder da rede quais sites abro** para **que ninguém no caminho monte meu histórico pelo DNS**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | perfil novo | abre as configurações | "DNS do sistema" está marcado e nenhum servidor DoH é configurado | unitário + E2E |
| CA-02 | a pessoa escolhe Quad9 | abre um site | o nome é perguntado a `https://dns.quad9.net/dns-query`, sem cair para o DNS comum | unitário + E2E |
| CA-03 | a pessoa digita um servidor `https://` próprio | salva | o servidor fica salvo, sem espaços, e passa a valer | unitário |
| CA-04 | endereço sem HTTPS, com usuário e senha ou malformado | salva | é recusado com explicação, sem gravar nem aplicar | unitário + E2E |
| CA-05 | Quad9 escolhido | reabre o Glove | continua Quad9, aplicado antes da primeira janela | unitário + E2E |

## 5. Comportamento e interface

Seção "DNS seguro", logo depois de "Proteção de IP". Um grupo de opções (radio) com DNS do sistema, Quad9, Mullvad, Cloudflare e Outro servidor. As quatro primeiras valem ao clicar. "Outro servidor" mostra um campo de endereço e o botão "Salvar servidor". Uma nota avisa que, com servidor escolhido, as páginas não abrem se ele cair, e que janelas com proxy ou Tor continuam resolvendo pelo proxy.

| Situação | O que a pessoa vê | Log |
|---|---|---|
| Endereço próprio inválido | "Endereço do servidor inválido. Use um endereço https://, sem usuário nem senha." | — |
| Servidor escolhido fora do ar | A página de erro de rede comum | — |

**Acessibilidade:** `radiogroup` com nome da seção; o status fica num `role="status"`.

**Textos:** `settings.secureDns.*` em `pt-BR.ts`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `secure-dns.ts`, `settings.ts`, `channels.ts`, `glove-api.ts`, `schemas.ts` | Provedores, tipo `SecureDnsSettings`, canal `settings:set-secure-dns` validado com `v.variant` |
| `domain` | `secure-dns.ts` (+ teste), `preferences.ts` | Conferir o endereço próprio, montar as opções do Electron, ler do disco; preferências versão 13 |
| `application` | `settings-commands.ts` (`setSecureDns`) | Recusar o inválido, gravar, aplicar e avisar as janelas |
| `main` | `index.ts` | `app.configureHostResolver` logo depois do `ready` e a cada mudança |
| `ui` | `SecureDnsSection.tsx`, `Choice.tsx` (extraído de `SettingsPage.tsx`) | A seção |

Dados persistidos: `secureDns` em `preferences.json` (versão 13). Versões antigas migram para o DNS do sistema. Valor estragado volta ao DNS do sistema.

Dependências novas: nenhuma.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Só depois que a pessoa escolhe um servidor: as consultas de DNS vão para ele em vez do DNS do sistema. ADR-0005 ganhou a linha. No padrão, nada muda. |
| Grava algo em disco? | A escolha, em `preferences.json`. |
| Expõe algo novo à página web ou à UI via IPC? | Um canal novo da UI, com remetente autenticado pelo roteador e entrada validada por esquema e pelo domínio. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU | Nenhum medível: só muda para onde as consultas de DNS vão. |
| Algum dado pode ir para log? | Não. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-03 | `hostResolverOptions`, `normalizeDohTemplate`, `setSecureDns` | `src/main/domain/secure-dns.test.ts`, `src/main/application/settings-commands.test.ts` |
| CA-04 | Endereços recusados, sem gravar | os mesmos, e `tests/e2e/secure-dns.spec.ts` |
| CA-05 | Migração da versão 12 e leitura do disco | `src/main/domain/preferences.test.ts` |
| CA-01, CA-02, CA-04, CA-05 | Seção nas configurações, log de rede e reabertura | `tests/e2e/secure-dns.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] Domínio, comando e preferências com testes
- [x] IPC e aplicação no principal
- [x] Seção nas configurações
- [x] E2E
- [x] ADR-0005, requisitos e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Provedores e padrão | Quad9, Mullvad e Cloudflare · só Quad9 e Mullvad · Quad9 por padrão | Os três, com o padrão sem servidor novo (Matheus, 2026-11-24). O padrão virou "DNS do sistema" (`off`), porque o `automatic` do Chromium contata `dns.google` |

## 11. Homologação

- [ ] Escolher cada provedor no Windows e no Linux e abrir sites
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-24 | Criação |
