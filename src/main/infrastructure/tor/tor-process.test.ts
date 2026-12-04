import { existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  bundledTorCommand,
  freeLocalPort,
  torProcessLauncher,
  type TorCommand,
} from './tor-process';

const FAKE_TOR = join(__dirname, '../../../../tests/fixtures/fake-tor.mjs');

function fakeCommand(env: Record<string, string> = {}): TorCommand {
  return {
    file: process.execPath,
    args: [FAKE_TOR],
    libraryDirectory: null,
    geoipDirectory: null,
    env,
  };
}

const torDataDirectories = () =>
  readdirSync(tmpdir()).filter((name) => name.startsWith('glove-tor-') && !name.includes('fetch'));

describe('torProcessLauncher (FEAT-035)', () => {
  it('lê o progresso, para quando pedido e apaga a pasta de dados', async () => {
    const before = new Set(torDataDirectories());
    const port = await freeLocalPort();
    const progress: number[] = [];
    let onExit: () => void = () => undefined;
    const exited = new Promise<void>((resolve) => {
      onExit = resolve;
    });
    let onDone: () => void = () => undefined;
    const done = new Promise<void>((resolve) => {
      onDone = resolve;
    });
    const handle = torProcessLauncher(fakeCommand()).launch(port, {
      onProgress: (value) => {
        progress.push(value);
        if (value === 100) onDone();
      },
      onExit,
    });
    const created = torDataDirectories().filter((name) => !before.has(name));
    expect(created).toHaveLength(1);
    await done;
    expect(progress).toEqual([10, 100]);
    void handle.stop();
    await exited;
    expect(existsSync(join(tmpdir(), created[0] ?? 'x'))).toBe(false);
  });

  it('avisa quando o tor sai sozinho', async () => {
    const port = await freeLocalPort();
    await new Promise<void>((resolve) => {
      torProcessLauncher(fakeCommand({ FAKE_TOR_FAIL: '1' })).launch(port, {
        onProgress: () => undefined,
        onExit: resolve,
      });
    });
  });

  it('avisa quando o executável não existe', async () => {
    const port = await freeLocalPort();
    await new Promise<void>((resolve) => {
      torProcessLauncher({
        ...fakeCommand(),
        file: '/caminho/que/nao/existe/tor',
        args: [],
      }).launch(port, { onProgress: () => undefined, onExit: resolve });
    });
  });

  it('sem o executável, avisa uma vez só e não deixa pasta de dados para trás', async () => {
    const before = new Set(torDataDirectories());
    const port = await freeLocalPort();
    const onExit = vi.fn();
    await new Promise<void>((resolve) => {
      torProcessLauncher({
        ...fakeCommand(),
        file: '/caminho/que/nao/existe/tor',
        args: [],
      }).launch(port, {
        onProgress: () => undefined,
        onExit: () => {
          onExit();
          resolve();
        },
      });
    });
    // Dá tempo de um eventual `exit` depois do `error`.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(onExit).toHaveBeenCalledOnce();
    expect(torDataDirectories().filter((name) => !before.has(name))).toEqual([]);
  });

  it('parar duas vezes é inofensivo', async () => {
    const port = await freeLocalPort();
    const onExit = vi.fn();
    const exited = new Promise<void>((resolve) => {
      onExit.mockImplementation(resolve);
    });
    const handle = torProcessLauncher(fakeCommand()).launch(port, {
      onProgress: () => undefined,
      onExit,
    });
    void handle.stop();
    void handle.stop();
    await exited;
    expect(onExit).toHaveBeenCalledOnce();
  });
});

describe('bundledTorCommand', () => {
  it('aponta para o tor e os dados geoip do pacote', () => {
    const command = bundledTorCommand(join('/opt', 'glove', 'tor-bundle'));
    expect(command.file).toBe(
      join('/opt', 'glove', 'tor-bundle', 'tor', process.platform === 'win32' ? 'tor.exe' : 'tor'),
    );
    expect(command.libraryDirectory).toBe(join('/opt', 'glove', 'tor-bundle', 'tor'));
    expect(command.geoipDirectory).toBe(join('/opt', 'glove', 'tor-bundle', 'data'));
    expect(command.args).toEqual([]);
  });

  it('FEAT-116: stop resolve só depois que o processo terminou', async () => {
    const port = await freeLocalPort();
    const onExit = vi.fn();
    const handle = torProcessLauncher(fakeCommand()).launch(port, {
      onProgress: () => undefined,
      onExit,
    });
    await handle.stop();
    expect(onExit).toHaveBeenCalledOnce();
    await expect(handle.stop()).resolves.toBeUndefined();
  });
});
