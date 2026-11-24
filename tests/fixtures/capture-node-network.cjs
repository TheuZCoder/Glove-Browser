// Carregado com `-r` no processo principal do Glove pelo teste de
// privacidade (FEAT-039). Anota, uma linha JSON por contato, cada `fetch` e cada resolução de
// nome feitos pelo Node, que não aparecem no log de rede do Chromium.
'use strict';

const { appendFileSync } = require('node:fs');
const diagnostics = require('node:diagnostics_channel');
const dns = require('node:dns');

const LOG_PATH = process.env.GLOVE_NODE_NETWORK_LOG;

function record(kind, target) {
  if (LOG_PATH) appendFileSync(LOG_PATH, `${JSON.stringify({ kind, target: String(target) })}\n`);
}

// Prova de que o gancho carregou: sem ela, um log vazio não diria nada.
record('hook', 'loaded');

// O `fetch` do Node é o undici, que publica cada requisição neste canal.
diagnostics.subscribe('undici:request:create', ({ request }) => {
  record('fetch', `${request.origin}${request.path}`);
});

// Qualquer outra conexão do Node por nome passa por `dns.lookup`.
for (const target of [dns, dns.promises]) {
  const original = target.lookup;
  target.lookup = function lookup(hostname, ...rest) {
    record('dns', hostname);
    return original.call(this, hostname, ...rest);
  };
}
