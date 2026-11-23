# 04 — Modelo de ameaças

**Status:** Rascunho · **Última revisão:** 2026-11-16

Define contra quem o Glove protege e contra quem **não** protege, para que as promessas da interface sejam honestas.

## Ativos

- Histórico de navegação e consultas de busca.
- Cookies, sessões autenticadas e dados de sites (localStorage, IndexedDB).
- Endereço IP e informações do dispositivo (fingerprint).
- Permissões concedidas (câmera, microfone, localização).
- Arquivos baixados e o sistema de arquivos do usuário.
- A integridade do próprio binário do navegador.

## Adversários e escopo

| Adversário | Exemplo | Protegemos na 1.0? | Como |
|---|---|---|---|
| Redes de anúncio e rastreadores de terceiros | Pixels, scripts de analytics, cookies de terceiros | **Sim** | Bloqueador, cookies de terceiros bloqueados, remoção de parâmetros de rastreio |
| Site malicioso tentando sair da página | Exploit de renderer, phishing de permissão | **Sim** (até onde o Chromium protege) | Sandbox, isolamento, permissões explícitas, atualização rápida do Electron |
| Site tentando identificar o usuário entre sessões | Fingerprinting por canvas, fontes, WebGL | **Parcial** | UA neutro, WebRTC sem IP, idioma só o principal, sem API de fontes (FEAT-034, D-11 = A). Canvas, WebGL e áudio ficam abertos |
| Outra pessoa com acesso ao computador depois da sessão | Ver histórico de janela privada | **Sim**, no modo privado | Sessão em memória |
| Malware com o mesmo usuário do sistema operacional | Ler arquivos do perfil | **Não** | Fora do escopo; `safeStorage` dificulta, mas não impede |
| Provedor de internet ou rede local observando tráfego | Ver domínios visitados | **Parcial** | HTTPS por padrão; DNS seguro (DoH) como decisão futura; proxy por janela com DNS pelo proxy (FEAT-033); janela Tor (FEAT-035) |
| Adversário global ou estatal | Correlação de tráfego | **Não** | Recomendar o Tor Browser |
| O próprio projeto Glove | Coletar dados de usuários | **Sim** | Zero telemetria, código aberto, requisições documentadas (ADR-0005) |

## Consequências para a interface

- O selo "Protegido" significa "bloqueador ativo nesta aba", não "anônimo".
- Qualquer modo de IP oculto deve explicar o que protege e o que não protege, com link para o Tor Browser para quem precisa de anonimato forte.
