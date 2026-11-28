# FEAT-080 — Economia na bateria

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/080-economia-na-bateria` |
| **Requisitos** | RF-RES-13 (novo), RF-RES-03 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 13 |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

O perfil Equilíbrio, que é o padrão, suspende abas só depois de 30 minutos e deixa um site usar até 60% de um núcleo. Na tomada, tudo bem. Fora dela, isso gasta a bateria, e ninguém lembra de trocar o perfil ao desligar o carregador.

## 2. Objetivo e fora de escopo

**Objetivo:** com a opção "Economizar na bateria" (ligada por padrão), o notebook fora da tomada faz o Equilíbrio usar as regras do Economia: suspensão em 5 minutos, orçamento de CPU de 30% e dieta de página. Ao ligar na tomada, volta ao Equilíbrio sozinho. A troca vem pelos eventos do sistema, sem consultar a bateria de tempos em tempos.

**Fora de escopo:**
- Nível de carga (ex.: só abaixo de 20%): o Electron não dá a porcentagem; e consultar o sistema seria trabalho periódico.
- Mudar Economia ou Desempenho: foram escolhas explícitas do usuário.
- Aviso fora das configurações (chip na barra): a troca não quebra página nenhuma; a dieta, quando age, já mostra o chip dela.

## 3. Histórias de usuário

- Como **pessoa que usa notebook**, quero que o navegador gaste menos sozinho quando tiro o carregador, e volte ao normal quando ligo.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Perfil Equilíbrio, opção ligada | O computador passa para a bateria | Valem as regras do Economia, e as configurações dizem "Na bateria agora" | unitário e E2E |
| CA-02 | O mesmo, na bateria | O computador volta para a tomada | Volta o Equilíbrio | unitário e E2E |
| CA-03 | Opção desligada | Na bateria | Nada muda | unitário e E2E |
| CA-04 | Perfil Economia ou Desempenho | Na bateria | O perfil continua o escolhido | unitário |
| CA-05 | Preferências da versão 19 | O Glove abre | A opção vem ligada; nada mais muda | unitário |

## 5. Comportamento e interface

Configurações → Desempenho → Uso de memória: um interruptor "Economizar na bateria", abaixo dos perfis, com a dica do que ele faz. Enquanto vale, aparece "Na bateria agora: usando as regras do Economia." A busca das configurações acha por "bateria", "notebook" e "energia".

O perfil que vale é calculado na hora por `effectiveResourceProfile`, e só os guardas de recursos (suspensão, orçamento de CPU e dieta) o leem. A preferência salva continua sendo a do usuário.

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `domain` | `resources/battery-saver.ts`, `preferences.ts` (v20, `batterySaver`) | Regra pura do perfil que vale |
| `infrastructure` | `electron/power-source.ts` | `powerMonitor`: estado inicial e eventos `on-battery`/`on-ac` |
| `composition` | `resource-guards.ts`, `cpu-budget.ts`, `browser-snapshot.ts`, `settings-handlers.ts`, `index.ts` | Os guardas usam o perfil que vale; ao trocar a fonte de energia, reagendam e avisam a UI |
| `main/ipc` + `contracts` | `settings:set-battery-saver` (boolean); `SettingsState.batterySaver`, `batterySavingNow` | |
| `ui` | `settings/PreferenceSections.tsx`, i18n | Interruptor e aviso |

### 6.3 Dados persistidos

`preferences.json` versão 20 ganha `batterySaver` (boolean, padrão `true`). Da versão 19 para trás, entra ligado.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não |
| Grava algo em disco? Como se comporta no modo privado? | Só a preferência. Vale para todas as janelas |
| Expõe algo novo à página web ou à UI via IPC? | Um canal da UI com boolean validado e remetente autenticado |
| Pede alguma permissão sensível? | Não |
| Impacto esperado de memória/CPU e como será medido | Dois ouvintes de eventos do sistema, nada periódico. Na bateria, economiza o que o perfil Economia economiza (benchmark FEAT-037, cenário de suspensas) |
| Algum dado pode ir para log? Qual? | Nenhum |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-04 | Perfil que vale em cada combinação | `src/main/domain/resources/battery-saver.test.ts` |
| CA-05 | Migração da versão 19 | `src/main/domain/preferences.test.ts`, `infrastructure/storage/migrations.test.ts` |
| CA-01..CA-03 | O teste emite `on-battery` e `on-ac`; o aviso aparece e some, e a dieta de página (só do Economia) age na bateria e não na tomada | `tests/e2e/battery-saver.spec.ts` |

## 9. Tarefas

- [x] `domain` e preferência v20
- [x] Fonte de energia e guardas de recursos
- [x] IPC e UI
- [x] Testes
- [x] Requisito RF-RES-13, README e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Ligada por padrão? | Sim · Não | Sim: leveza é a prioridade, e o Equilíbrio é o padrão de quem nunca abriu as configurações |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows (notebook) · Linux
- [ ] Tirar o carregador com as configurações abertas mostra o aviso; ligar de novo tira
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-28 | Criação, implementação e testes |
