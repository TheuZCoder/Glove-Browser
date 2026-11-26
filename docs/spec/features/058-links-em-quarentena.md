# FEAT-058 — Links de fora em quarentena

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/058-links-em-quarentena` |
| **Requisitos** | RF-PRV-20 (novo), RF-PRV-02 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 8 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Links de e-mail e de chat são os mais rastreados (o clique liga o seu e-mail à visita) e o caminho mais comum de phishing. Abertos na janela comum, eles chegam com os cookies das suas contas. Até aqui o Glove nem recebia links de outros aplicativos: abrir o Glove de novo criava um segundo processo no mesmo perfil.

## 2. Objetivo e fora de escopo

**Objetivo:**
- O Glove recebe links http(s) de outros aplicativos: na partida, e com ele já aberto (uma instância por perfil).
- Com a quarentena ligada (padrão), o link abre numa **janela privada**, sem os cookies das contas e sem deixar rastro, com o aviso "Link de outro app".
- Um clique no aviso leva a página para uma janela normal e fecha a aba em quarentena.
- Uma opção em Configurações > Privacidade desliga a quarentena.
- O instalador registra o Glove como navegador (Windows: Aplicativos padrão; Linux: `x-scheme-handler/http(s)`), sem virar o padrão sozinho.

**Fora de escopo:**
- Tornar o Glove o navegador padrão sem o usuário pedir.
- Abrir arquivos `.html` locais por associação de arquivo.
- Liberar sites confiáveis da quarentena por domínio: fica para depois, se for pedido.

## 3. Histórias de usuário

- Como **quem clica em links de e-mail**, quero **que eles abram longe das minhas contas** para **não ser rastreado nem cair em phishing logado**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Quarentena ligada | Um link de outro app abre o Glove | Só uma janela privada com a página, com o aviso "Link de outro app"; numa janela privada já aberta (sem Tor), vira uma aba nela | unitário · E2E |
| CA-02 | Aba em quarentena | O usuário clica no aviso | A página abre numa janela normal e a aba privada fecha | unitário · E2E |
| CA-03 | Quarentena desligada | Chega um link | Ele abre na janela normal mais recente | unitário · E2E |
| CA-04 | Glove já aberto | Outro app abre um link | A segunda instância passa o link para a primeira e sai | E2E |
| CA-05 | Glove já aberto | O usuário abre o Glove de novo, sem link | Ganha uma janela normal nova | unitário |
| CA-06 | Linha de comando com `file:`, `javascript:`, opções ou endereço gigante | O Glove abre | Nada é aberto a partir dela | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. `app.requestSingleInstanceLock()`: uma instância por perfil. A segunda manda os argumentos para a primeira (`second-instance`) e sai; no macOS, `open-url`.
2. `externalLinkOf(argv)` pega o último argumento que é um endereço http(s) válido.
3. `ExternalLinks` espera a partida terminar e então manda o link para a janela privada (ou normal) mais nova, ou abre uma.
4. A aba fica marcada (`quarantined`); a barra mostra o aviso, e o clique chama `tabs:open-normally`.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Argumento que não é link | Nada | Nada |

**Acessibilidade:** o aviso é um botão com nome "Este link veio de outro aplicativo e abriu em quarentena. Abrir normalmente".

**Textos:** `pt-BR/insights.ts` (`quarantine`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `page-status.ts` (`quarantined`), `settings.ts`, canais `tabs:open-normally` e `settings:set-quarantine-external-links` | Aviso e opção |
| `domain` | `external-links/external-link.ts`, `preferences.ts` (v17) | Qual argumento é link |
| `application` | `external-links.ts`, `tab-manager.ts`, `tab-record.ts`, `settings-commands.ts` | Para qual janela vai |
| `composition` | `external-links.ts`, `session-saving.ts`, `updates.ts`, `index.ts` | Instância única e eventos do app |
| `build` | `installer.nsh`, `package.json` (`protocols`) | Registro como navegador |
| `ui` | `PageStatusChips.tsx`, `PreferenceSections.tsx`, `BrowserChrome.tsx` | Aviso e opção |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só a opção. A aba em quarentena é de janela privada: nada fica. |
| Expõe algo novo à página web ou à UI via IPC? | À UI, um comando sem entrada. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Uma janela privada só quando chega um link, reaproveitada para os próximos. A instância única evita um segundo processo inteiro no mesmo perfil. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-06 | Argumentos | `src/main/domain/external-links/external-link.test.ts` |
| CA-01, CA-02, CA-03, CA-05 | Roteador | `src/main/application/external-links.test.ts` |
| CA-01 a CA-04 | Link na partida e na segunda instância | `tests/e2e/external-links.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `composition`, `ui`, instalador
- [x] Testes dos critérios de aceite
- [x] RF-PRV-20 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Quarentena ligada por padrão | Ligada · Desligada | Ligada: é a proteção; quem não quiser desliga em um clique |
| 2 | Onde abrir | Janela privada · Partição própria por link | Janela privada (FEAT-004), reaproveitada: uma partição por link gastaria memória sem ganho real |
| 3 | Abrir o Glove de novo sem link | Focar a janela · Janela nova | Janela nova, como os outros navegadores |

## 11. Homologação

- [ ] Instalado no Windows: aparece em Aplicativos padrão e recebe links de e-mail
- [ ] Instalado no Linux (.deb): `xdg-open https://...` chega ao Glove
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
