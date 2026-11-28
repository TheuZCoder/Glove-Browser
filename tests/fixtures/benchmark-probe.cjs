// Carregado com `-r` no processo principal do Glove pelo benchmark de recursos (FEAT-063).
// Recebe por um soquete local funções para rodar no processo principal, como o
// `app.evaluate` do Playwright, mas sem DevTools nem inspetor ligados: o Playwright conectado
// deixa toda aba "visível" para a página e pesa no processo principal, e o benchmark mediria
// um Glove diferente do que o usuário roda.
'use strict';

const { writeFileSync } = require('node:fs');
const Module = require('node:module');
const net = require('node:net');

const PORT_FILE = process.env.GLOVE_BENCHMARK_PROBE_PORT_FILE;
const TOKEN = process.env.GLOVE_BENCHMARK_PROBE_TOKEN;

// O módulo `electron` ainda não existe quando um gancho `-r` roda: ele chega no primeiro
// `require('electron')` do próprio Glove, e é aí que o soquete abre.
const originalLoad = Module._load;
Module._load = function load(request, ...rest) {
  const loaded = originalLoad.call(this, request, ...rest);
  if (request === 'electron') {
    Module._load = originalLoad;
    listen(loaded);
  }
  return loaded;
};

function listen(electron) {
  if (!PORT_FILE || !TOKEN) return;
  const server = net.createServer((socket) => {
    let buffered = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      buffered += chunk;
      let end = buffered.indexOf('\n');
      while (end >= 0) {
        const line = buffered.slice(0, end);
        buffered = buffered.slice(end + 1);
        void answer(electron, socket, line);
        end = buffered.indexOf('\n');
      }
    });
    socket.on('error', () => socket.destroy());
  });
  // Só a máquina local, e só quem conhece o segredo que o benchmark gerou.
  server.listen(0, '127.0.0.1', () => {
    writeFileSync(PORT_FILE, String(server.address().port));
  });
  electron.app.on('will-quit', () => server.close());
}

async function answer(electron, socket, line) {
  let id = null;
  try {
    const request = JSON.parse(line);
    id = request.id;
    if (request.token !== TOKEN) throw new Error('Segredo errado.');
    // Só o benchmark fala com este soquete; o código vem do próprio repositório.
    const run = new Function(`return (${request.source});`)();
    const value = await run(electron, request.arg);
    socket.write(`${JSON.stringify({ id, ok: true, value })}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    socket.write(`${JSON.stringify({ id, ok: false, error: message })}\n`);
  }
}
