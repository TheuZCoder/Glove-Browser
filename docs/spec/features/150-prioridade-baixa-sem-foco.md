# FEAT-150 — Prioridade baixa com o Glove fora da frente

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/150-prioridade-baixa-sem-foco` |
| **Requisitos** | RF-RES-24 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-11 |

## 1. Problema

Com um jogo na frente e o Glove atrás (Discord, uma live, um guia), as páginas do Glove disputam os núcleos com o jogo de igual para igual sempre que acordam. Num processador de 4 a 6 núcleos isso aparece como queda de quadros. Item 3 de [PROPOSTAS-GAMERS.md](../../PROPOSTAS-GAMERS.md).

## 2. Objetivo e fora de escopo

**Objetivo:** quando nenhuma janela do Glove está em foco, os processos das páginas passam para prioridade "abaixo do normal" no sistema; ao voltar para o Glove, voltam ao normal. Abas tocando som ou em chamada ficam normais. Vale nos perfis Economia e Equilíbrio; no Desempenho, nada muda.

**Fora de escopo:**
- Linux e macOS: lá, um programa comum consegue baixar a prioridade de um processo, mas não devolver (voltar de `nice 10` para 0 pede administrador). A página ficaria lenta para sempre, então o recurso só liga no Windows.
- Uma chave nas configurações: o perfil já é a escolha de "Glove sem freios" (Desempenho). Se a homologação mostrar algum caso que peça desligar sem mudar o perfil, vira uma opção.
- Processo principal, GPU e serviço de áudio: ficam normais, para a interface, o vídeo do modo mini e o som não picotarem.

## 3. Histórias de usuário

- Como **quem joga com o Glove aberto atrás**, quero **que o jogo ganhe o processador primeiro** para **não perder quadros por causa do navegador**.
- Como **quem joga ouvindo uma live ou numa chamada do Discord**, quero **que o som não picote**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Windows, perfil Equilíbrio | O usuário vai para outro programa | Os processos das páginas ficam "abaixo do normal"; ao voltar, normais | unitário + manual |
| CA-02 | Uma aba tocando som ou com câmera/microfone em uso | O usuário vai para outro programa | O processo dela fica normal | unitário |
| CA-03 | Glove fora da frente | Uma aba começa ou para de tocar | Um segundo depois, o processo dela volta ao normal ou baixa | unitário |
| CA-04 | Perfil Desempenho | O usuário vai para outro programa | Nada muda; trocar para Desempenho com o Glove fora devolve tudo | unitário |
| CA-05 | Linux ou macOS | O usuário vai para outro programa | Nada muda | unitário |
| CA-06 | Duas janelas do Glove | O usuário passa de uma para a outra | Nada muda | unitário |

## 5. Comportamento e interface

Nada novo na interface. No Gerenciador de Tarefas do Windows, aba "Detalhes", os processos `Glove.exe` das páginas aparecem com prioridade "Abaixo do normal" enquanto outro programa está na frente.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `resources/background-priority.ts` | Quais processos baixar (só `Tab`, menos os que tocam som ou estão em chamada) e em que perfil |
| `application` | `background-priority.ts` | Baixa ao sair, devolve ao voltar, junta as mudanças das abas em 1 s enquanto está fora |
| `infrastructure/electron` | `process-priority.ts`, `app-focus.ts` | `os.setPriority` do Node (sem dependência); foco de todas as janelas do app |
| `composition` | `background-priority.ts`, `resource-guards.ts` | Liga ao perfil, às abas e à câmera/microfone em uso |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não |
| Grava algo em disco? | Não |
| Expõe algo novo à página? | Não |
| Isolamento | Não muda: só a prioridade do processo, não o sandbox nem o modelo de processos |
| Memória/CPU | Zero de RAM. Uma leitura de `app.getAppMetrics()` e uma chamada por processo ao sair e ao voltar; enquanto fora, no máximo uma refeita por segundo, e só se as abas mudarem. Nada periódico. Sem benchmark: com o Glove na frente (o cenário do benchmark), nada roda |
| Log | Nada |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..CA-05 | Regras e o ciclo sair/voltar | `src/main/domain/resources/background-priority.test.ts`, `src/main/application/background-priority.test.ts` |
| CA-06 | Foco entre janelas do Glove | `src/main/infrastructure/electron/app-focus.test.ts` |

Sem E2E: no contêiner (Linux) o recurso fica desligado, e trocar o foco para outro programa não é reproduzível no Xvfb.

## 9. Tarefas

- [x] Spec
- [x] Código e testes
- [ ] Homologação no Windows: um jogo pesado com o Glove atrás, uma live com som e uma chamada do Discord; conferir a prioridade no Gerenciador de Tarefas, que nada picota e que o Glove volta rápido ao clicar nele
