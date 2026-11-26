# BUG-002 — Janela Tor aberta logo depois de outra fechar fica sem conexão

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `bugfix/002-tor-porta-ao-reabrir` |
| **Gravidade** | Média (a janela falha fechada: nada sai sem o Tor, mas ela não navega) |
| **Requisito/feature afetado** | FEAT-035 (janela Tor), ADR-0006 |
| **Versão onde ocorre** | 0.1.0 / `261d19b` (develop) |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Como reproduzir

Achado pelos testes de confiabilidade (`tor-service.races.test.ts`); depende do tempo, raro à mão.

1. Abrir uma janela Tor sem outra janela Tor aberta.
2. Fechá-la antes de o Glove terminar de escolher a porta SOCKS livre.
3. Abrir outra janela Tor logo em seguida.

**Ambiente:** qualquer sistema. Uma variação: a escolha da porta falha depois de a primeira janela
fechar; a janela Tor seguinte nunca inicia o tor.

## 2. Comportamento esperado × observado

- **Esperado:** a janela nova conecta à rede Tor pela porta que a sessão dela usa.
- **Observado:** o tor é iniciado na porta escolhida para a janela que já fechou, e a sessão da
  janela nova aponta para outra porta, onde nada escuta. Todas as páginas falham no proxy. Na
  variação, a contagem de janelas fica negativa e a janela seguinte não inicia o tor.

## 3. Causa raiz

`TorService.acquire` esperava `this.port` e, ao voltar, não conferia se aquela promessa ainda era a
atual. `release` zera a porta quando a última janela fecha; uma janela nova cria outra promessa.
A espera antiga, ao terminar, via `users > 0` (da janela nova) e iniciava o tor na porta antiga.
Na falha, `acquire` descontava a janela, mas `release` (chamado sempre que a janela fecha) já
tinha descontado: a mesma janela saía duas vezes da conta.

## 4. Correção

Em `src/main/application/tor-service.ts`, `acquire` guarda a promessa que esperou:

- se ela já não é a atual ao terminar, devolve a porta sem iniciar nada (a janela nova cuida disso);
- na falha, não desconta a janela (ela sai da conta em `release`, ao fechar) e só zera a porta se
  ela ainda é a atual, para a próxima janela tentar outra.

## 5. Teste de regressão

| Teste | Arquivo | Falhava antes da correção? |
|---|---|---|
| fechar e abrir outra janela durante a espera usa a porta da janela nova | `src/main/application/tor-service.races.test.ts` | Sim |
| a porta que falha depois de a janela fechar não estraga a contagem | `src/main/application/tor-service.races.test.ts` | Sim |
| duas janelas esperando a mesma porta que falha: a próxima ainda inicia o tor | `src/main/application/tor-service.races.test.ts` | Não (garante a contagem) |

## 6. Impacto em privacidade, segurança e recursos

Nenhuma requisição nova, nenhum dado gravado, nenhum IPC novo. A janela continua falhando fechada
quando o tor não está pronto. Sem custo de memória ou CPU.

## 7. Homologação

- [ ] Passos de reprodução não reproduzem mais o bug em build de produção
- [ ] Teste de regressão incluído na CI
- **Homologado por / data:**
