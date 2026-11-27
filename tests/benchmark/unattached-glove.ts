import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type * as Electron from 'electron';
import electronPath from 'electron';

/**
 * O Glove aberto sem o Playwright conectado (FEAT-063). Com DevTools ligado, o Chromium trata
 * toda aba como visível (as de fundo continuam desenhando) e o processo principal carrega o
 * inspetor: o benchmark media outro navegador. Aqui o Glove abre como o usuário abre, e as
 * funções rodam no processo principal por `tests/fixtures/benchmark-probe.cjs`.
 */

const REPOSITORY_ROOT = resolve(__dirname, '../..');
const PROBE = join(REPOSITORY_ROOT, 'tests/fixtures/benchmark-probe.cjs');
const PROBE_TIMEOUT_MS = 15_000;
const POLL_MS = 20;

/** O módulo `electron` como o processo principal o vê, só com o que o benchmark usa. */
export type ElectronModule = typeof Electron;

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type Reply = { id: number; ok: boolean; value?: unknown; error?: string };

export class UnattachedGlove {
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();

  private constructor(
    private readonly child: ChildProcess,
    private readonly socket: Socket,
    private readonly token: string,
  ) {
    let buffered = '';
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      buffered += chunk;
      let end = buffered.indexOf('\n');
      while (end >= 0) {
        this.settle(JSON.parse(buffered.slice(0, end)) as Reply);
        buffered = buffered.slice(end + 1);
        end = buffered.indexOf('\n');
      }
    });
  }

  /** Abre o Glove com o perfil e as opções dados e espera o soquete da sonda. */
  static async launch(
    userDataDir: string,
    launchArgs: readonly string[],
  ): Promise<UnattachedGlove> {
    const probeDir = mkdtempSync(join(tmpdir(), 'glove-probe-'));
    const portFile = join(probeDir, 'port');
    const token = randomBytes(16).toString('hex');
    const runningAsRoot = process.getuid?.() === 0;
    const child = spawn(
      electronPath as unknown as string,
      [
        '-r',
        PROBE,
        ...(runningAsRoot ? ['--no-sandbox'] : []),
        `--user-data-dir=${userDataDir}`,
        '--host-resolver-rules=MAP *.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        ...launchArgs,
        REPOSITORY_ROOT,
      ],
      {
        cwd: REPOSITORY_ROOT,
        stdio: 'ignore',
        env: {
          ...process.env,
          GLOVE_BENCHMARK_PROBE_PORT_FILE: portFile,
          GLOVE_BENCHMARK_PROBE_TOKEN: token,
        },
      },
    );
    try {
      const port = await waitFor(() =>
        existsSync(portFile) ? readFileSync(portFile, 'utf8') : '',
      );
      const socket = await new Promise<Socket>((done, fail) => {
        const opened = connect(Number(port), '127.0.0.1', () => {
          done(opened);
        });
        opened.once('error', fail);
      });
      return new UnattachedGlove(child, socket, token);
    } catch (error) {
      child.kill('SIGKILL');
      throw error;
    } finally {
      rmSync(probeDir, { recursive: true, force: true });
    }
  }

  /** PID do processo principal. */
  get pid(): number {
    if (this.child.pid === undefined) throw new Error('O Glove não abriu.');
    return this.child.pid;
  }

  /**
   * Roda `fn` no processo principal, como `ElectronApplication.evaluate`. A função vai como
   * texto: não pode usar nada de fora dela, só o módulo `electron` e o argumento.
   */
  evaluate<Arg, Result>(
    fn: (electron: ElectronModule, arg: Arg) => Result,
    arg?: Arg,
  ): Promise<Awaited<Result>> {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((done, fail) => {
      this.pending.set(id, { resolve: done as (value: unknown) => void, reject: fail });
      this.socket.write(
        `${JSON.stringify({ id, token: this.token, source: fn.toString(), arg })}\n`,
      );
    });
  }

  /** Roda `fn` no mundo principal da UI da primeira janela, onde existe `window.glove`. */
  evaluateInUi<Arg, Result>(fn: (arg: Arg) => Result, arg?: Arg): Promise<Awaited<Result>> {
    const script = `(${fn.toString()})(${JSON.stringify(arg ?? null)})`;
    return this.evaluate(({ webContents }, code) => {
      const ui = webContents.getAllWebContents().find((c) => c.getURL().startsWith('glove://ui/'));
      if (!ui) throw new Error('A interface do Glove não abriu.');
      return ui.executeJavaScript(code) as Promise<Result>;
    }, script);
  }

  /** Espera a interface mostrar a primeira aba, como `launchGlove` dos testes E2E. */
  async waitForUi(): Promise<void> {
    await waitFor(() =>
      this.evaluateInUi(() => document.querySelector('.tab') !== null).catch(() => false),
    );
  }

  /** Fecha o Glove e espera o processo sair; à força se ele não sair a tempo. */
  async close(): Promise<void> {
    const exited = new Promise<void>((done) => {
      if (this.child.exitCode !== null) done();
      else
        this.child.once('exit', () => {
          done();
        });
    });
    void this.evaluate(({ app }) => {
      setTimeout(() => {
        app.quit();
      }, 0);
    }).catch(() => undefined);
    const timer = setTimeout(() => this.child.kill('SIGKILL'), PROBE_TIMEOUT_MS);
    await exited;
    clearTimeout(timer);
    this.socket.destroy();
  }

  private settle({ id, ok, value, error }: Reply): void {
    const pending = this.pending.get(id);
    if (!pending) return;
    this.pending.delete(id);
    if (ok) pending.resolve(value);
    else pending.reject(new Error(error ?? 'Falha na sonda do benchmark.'));
  }
}

/** Repete `read` até ela devolver algo verdadeiro ou o prazo acabar. */
export async function waitFor<T>(
  read: () => T | Promise<T>,
  timeoutMs = PROBE_TIMEOUT_MS,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error('Tempo esgotado esperando o Glove.');
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
}
