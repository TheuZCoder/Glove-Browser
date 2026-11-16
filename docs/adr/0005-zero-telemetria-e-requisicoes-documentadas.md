# ADR-0005 — Zero telemetria e lista fechada de requisições do navegador

**Status:** Proposto
**Data:** 2026-11-16
**Requisitos afetados:** RF-PRV-01, RF-PRV-08, RF-ADB-05, RF-UPD-03

## Contexto
O pilar de privacidade proíbe telemetria comportamental. Chromium e Electron têm serviços que fazem requisições por conta própria (dicionários do verificador ortográfico, pré-busca de DNS, `crashReporter` se ativado), e o bloqueador baixa listas.

## Decisão (proposta)
O navegador só pode fazer, sem ação explícita do usuário, as requisições desta tabela. Qualquer nova entrada exige novo ADR.

| Requisição | Destino | Dados enviados | Frequência | Pode desligar |
|---|---|---|---|---|
| Atualizar listas de filtros | CDN da Ghostery | Nenhum identificador; apenas o GET do arquivo | Configurável (padrão: 1x/dia) | Sim |
| Verificar atualização do Glove (Fase 4) | GitHub Releases | Versão e plataforma no caminho da URL | Ao iniciar e a cada 24 h | Sim |

Proibido por padrão:
- `crashReporter` (nunca envia; se um dia existir, será local e com envio manual).
- Download automático de dicionários (`session.setSpellCheckerDictionaryDownloadURL` apontando para lugar nenhum até o usuário ativar).
- Pré-busca de DNS e pré-conexão especulativa (`session.setPreconnect`/flags do Chromium), salvo decisão futura.
- Sugestões de busca enviadas ao buscador enquanto digita (opt-in em RF-DAT-04).
- Favicons ou miniaturas buscados de serviços de terceiros na nova guia.

## Consequências
- Teste automatizado de privacidade (Fase 1): inicia o app com proxy de captura, sem abrir sites, e falha se aparecer requisição fora da tabela.
- Atalhos da nova guia não podem carregar ícones remotos.
