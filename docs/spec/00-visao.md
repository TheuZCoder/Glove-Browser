# 00 — Visão do produto

**Status:** Aceito · **Última revisão:** 2026-11-16

## Declaração de visão

O Glove é um navegador de desktop baseado em Chromium que entrega **privacidade por padrão**, **bloqueio de anúncios e rastreadores embutido** e **uso mínimo de recursos**, sem contas, sem telemetria e sem serviços desnecessários rodando em segundo plano. Ele deve ser rápido, discreto e simples.

## Pilares (em ordem de prioridade quando houver conflito)

1. **Segurança e atualização.** Isolamento de páginas, permissões explícitas, dados locais protegidos e acompanhamento das correções do Chromium. Nunca trocamos isolamento de segurança por economia de RAM.
2. **Privacidade e anonimato.** Nada de telemetria comportamental, histórico enviado a servidores ou criação de conta. Proteção contra rastreadores, isolamento de dados entre sites, modo privado sem persistência. Evolução gradual rumo a anonimato forte (ocultar IP).
3. **Bloqueador embutido.** Funciona sem extensão, mostra quantos bloqueios ocorreram e aceita exceções por site.
4. **Consumo mínimo de recursos.** Suspensão/descarte de abas inativas, limite de atividade em segundo plano e escolha do usuário entre economia e desempenho.

> A ordem acima foi aceita pelo mantenedor em 2026-11-16 (D-01 em [DECISOES-EM-ABERTO.md](../DECISOES-EM-ABERTO.md)). A justificativa: um navegador "privado" que é inseguro deixa de ser privado; e o bloqueador é parte da privacidade.

## Público-alvo inicial

- Pessoas que querem um navegador "que já vem protegido", sem configurar extensões.
- Usuários de máquinas modestas, que sofrem com o consumo de RAM de navegadores comuns.
- Usuários técnicos que valorizam código aberto e auditável.

## Objetivos da versão 1.0

- Navegação estável em sites populares (vídeo, e-mail, redes sociais, bancos) com abas, histórico, favoritos e downloads.
- Bloqueio de anúncios e rastreadores ativo de fábrica, com contador e exceções por site.
- Modo privado real (sessão em memória, descartada ao fechar).
- Gerenciador de permissões com pergunta ao usuário.
- Suspensão automática de abas inativas com perfis de energia.
- Pacotes assinados e mecanismo de atualização que não vaza dados de navegação.
- Zero telemetria e zero requisições de rede feitas pelo navegador por conta própria, exceto as documentadas (listas de filtros e verificação de atualização), todas desativáveis.

## Não objetivos (até decisão em contrário)

- **Contas de usuário e servidor de sincronização.** Contrariam o pilar de "sem conta". Levar os dados de um computador a outro por um arquivo cifrado com senha, sem conta e sem servidor, está no escopo (ADR-0020).
- **Loja ou suporte completo a extensões do Chrome.** O Electron só suporta parte da API de extensões; ver D-12.
- **Anonimato equivalente ao Tor Browser na v1.0.** O Tor Browser depende de um conjunto amplo de proteções contra fingerprinting feitas no próprio motor (Firefox). Um navegador Electron não consegue garantir o mesmo nível; prometer isso seria enganoso. Um "modo Tor" pode existir, mas comunicado como proteção de IP, não anonimato absoluto (ver ADR-0006).
- **Versões mobile.**
- **Funcionalidades de IA, carteiras cripto, notícias patrocinadas ou recompensas.**

## Métricas de sucesso (medidas localmente, nunca coletadas)

| Métrica | Meta proposta para 1.0 |
|---|---|
| Memória com 1 aba (nova guia) | ≤ 250 MB somando todos os processos |
| Memória com 10 abas, 8 suspensas | ≤ 40% da mesma sessão sem suspensão |
| Tempo de inicialização a frio até a barra de endereço utilizável | ≤ 1,5 s em SSD |
| Requisições de rede do navegador sem ação do usuário | Somente as documentadas no ADR-0005 |
| Bloqueio em página de teste de anúncios (ex.: lista de referência interna) | ≥ 95% das requisições de anúncio conhecidas |

As metas são hipóteses iniciais e serão recalibradas após o primeiro benchmark (ver TODO, Fase 1).
