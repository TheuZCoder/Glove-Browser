# ADR-0021 — Lista de sites perigosos conferida no computador, num índice compacto

**Status:** Aceito
**Data:** 2026-11-30
**Decisão relacionada:** item 7 de [PROPOSTAS-RODADA-4.md](../PROPOSTAS-RODADA-4.md), aprovado pelo Matheus; FEAT-119
**Requisitos afetados:** RF-ADB-11, ADR-0005 (nova linha), RNF-PERF (memória)

## Contexto
O Glove não usa o Safe Browsing do Google: ele manda prefixos de endereços para fora. As listas do bloqueador pegam anúncios, rastreadores e a `badware` do uBlock, mas não os sites de golpe e de malware, que mudam todo dia. As listas públicas do URLhaus (malware, abuse.ch) e de phishing (OpenPhish, PhishTank) são CC0/MIT e saem no formato do uBlock. A proposta estimava +0,3 a +1,5 MB.

## Opções consideradas
1. **As listas dentro do motor do bloqueador (Ghostery)** — nenhum código novo. Medido em 2026-11-30 com as listas do dia (112 mil endereços de malware, 40 mil de phishing): o motor serializado passa de 5,2 MB para 18,5 MB (+13 MB de memória, para sempre), e montar o motor leva +1,3 s a cada atualização.
2. **Índice próprio de números** — cada endereço vira um hash de 53 bits; a lista inteira é um vetor ordenado consultado por busca binária, só quando uma página ou um frame vai abrir. Medido: 154 750 entradas em 1,18 MB, 210 ms para montar, 1 ms para carregar do disco, 2 µs por consulta. Contras: código próprio; um hash de 53 bits pode colidir (≈1 em 10⁹ por página aberta).
3. **Serviço de reputação na rede** — sempre atual. Contras: manda os endereços visitados para fora; recusado pelo ADR-0005.

## Decisão
Opção 2. As duas listas são baixadas de `malware-filter.gitlab.io` com o mesmo interruptor e o mesmo prazo das listas de filtros (24 h), viram o índice no computador e ficam em `dangerous-sites.bin` no perfil; o `filters:build` também gera o arquivo para o instalador. A página barrada vira "Site perigoso" com "Voltar" e "Abrir mesmo assim" (vale para o site até fechar o Glove).

Nova linha na tabela do ADR-0005:

| Requisição | Destino | Dados enviados | Frequência | Pode desligar |
|---|---|---|---|---|
| Baixar listas de sites perigosos (FEAT-119) | `malware-filter.gitlab.io` (listas públicas do URLhaus e de phishing) | Nenhum identificador; só o GET dos dois arquivos (~14 MB) | No máximo uma vez a cada 24 h, junto com as listas de filtros | Sim, pelo mesmo interruptor das listas |

## Consequências
- +1,2 MB de memória no processo principal, em vez de +13 MB.
- Só páginas e frames são conferidos; imagens, scripts e o resto não pagam nada.
- Um site legítimo que entre na lista por engano abre com "Abrir mesmo assim"; não há lista permanente de exceções.
- O teste de privacidade (FEAT-039) e a página "O que o Glove enviou" (FEAT-051) passam a aceitar o novo destino como "listas de filtros".
