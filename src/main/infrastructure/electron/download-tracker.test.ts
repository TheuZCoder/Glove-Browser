import { EventEmitter } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Session } from 'electron';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DownloadList } from '../../application/download-list';

const shell = vi.hoisted(() => ({ showItemInFolder: vi.fn(), openPath: vi.fn() }));
vi.mock('electron', () => ({ shell }));

const { trackDownloads } = await import('./download-tracker');

/** Um DownloadItem de mentira: o Glove só lê e escuta. */
class FakeItem extends EventEmitter {
  savePath = '';
  dialogOptions: unknown = null;
  received = 0;
  constructor(
    private readonly name: string,
    private readonly total = 100,
    private readonly url = 'https://example.com/arquivo',
  ) {
    super();
  }
  getFilename = () => this.name;
  getURL = () => this.url;
  getTotalBytes = () => this.total;
  getReceivedBytes = () => this.received;
  getSavePath = () => this.savePath;
  setSavePath = (path: string) => {
    this.savePath = path;
  };
  setSaveDialogOptions = (options: unknown) => {
    this.dialogOptions = options;
  };
  isPaused = () => false;
  canResume = () => false;
  pause = vi.fn();
  resume = vi.fn();
  cancel = vi.fn();
}

let directory: string;
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'glove-downloads-'));
  shell.showItemInFolder.mockClear();
});
afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

function setup(askWhereToSave = false, confirmRisky = vi.fn(() => Promise.resolve(false))) {
  const session = new EventEmitter();
  const list = new DownloadList(() => undefined);
  const onDownloadFromPage = vi.fn();
  trackDownloads(session as unknown as Session, {
    list,
    askWhereToSave: () => askWhereToSave,
    downloadsDirectory: () => directory,
    onDownloadFromPage,
    confirmRisky,
  });
  const start = (item: FakeItem, contentsId = 7) => {
    session.emit('will-download', {}, item, { id: contentsId });
  };
  return { list, start, onDownloadFromPage, confirmRisky };
}

describe('trackDownloads (RF-DAT-03)', () => {
  it('sem perguntar, salva na pasta de downloads e avisa a aba de origem', () => {
    const { list, start, onDownloadFromPage } = setup();
    const item = new FakeItem('relatorio.pdf');
    start(item, 42);
    expect(item.savePath).toBe(join(directory, 'relatorio.pdf'));
    expect(onDownloadFromPage).toHaveBeenCalledWith(42);
    expect(list.snapshot()).toMatchObject([{ fileName: 'relatorio.pdf', totalBytes: 100 }]);
  });

  it('nome que já existe no disco ganha número; dois downloads iguais ao mesmo tempo não colidem', () => {
    writeFileSync(join(directory, 'foto.jpg'), '');
    const { start } = setup();
    const first = new FakeItem('foto.jpg');
    const second = new FakeItem('foto.jpg');
    start(first);
    start(second);
    expect(first.savePath).toBe(join(directory, 'foto (1).jpg'));
    expect(second.savePath).toBe(join(directory, 'foto (2).jpg'));
  });

  it('o nome reservado é liberado quando o download termina', () => {
    const { start } = setup();
    const first = new FakeItem('a.txt');
    start(first);
    first.emit('done', {}, 'cancelled');
    const second = new FakeItem('a.txt');
    start(second);
    expect(second.savePath).toBe(join(directory, 'a.txt'));
  });

  it('perguntando onde salvar, o diálogo abre na pasta de downloads e nada é escolhido sozinho', () => {
    const { start } = setup(true);
    const item = new FakeItem('planilha.xlsx');
    start(item);
    expect(item.savePath).toBe('');
    expect(item.dialogOptions).toEqual({ defaultPath: join(directory, 'planilha.xlsx') });
  });

  it('cancelar o "salvar como" tira o download da lista', () => {
    const { list, start } = setup(true);
    const item = new FakeItem('x.zip');
    start(item);
    item.emit('done', {}, 'cancelled');
    expect(list.snapshot()).toEqual([]);
  });

  it('progresso e fim chegam à lista com o nome escolhido no diálogo', () => {
    const { list, start } = setup(true);
    const item = new FakeItem('x.zip');
    start(item);
    item.savePath = join(directory, 'outro-nome.zip');
    item.received = 40;
    item.emit('updated', {}, 'progressing');
    expect(list.snapshot()[0]).toMatchObject({ fileName: 'outro-nome.zip', receivedBytes: 40 });
    item.received = 100;
    item.emit('done', {}, 'completed');
    expect(list.snapshot()[0]).toMatchObject({ state: 'completed', receivedBytes: 100 });
  });

  it.each(['../../.bashrc', '..\\..\\autoexec.bat', '/etc/cron.d/x', 'sub/dir/arquivo.txt'])(
    'nome sugerido com caminho (%s) nunca sai da pasta de downloads',
    (name) => {
      const { start } = setup();
      const item = new FakeItem(name);
      start(item);
      expect(
        item.savePath.startsWith(directory + (process.platform === 'win32' ? '\\' : '/')),
      ).toBe(true);
      expect(item.savePath.slice(directory.length + 1)).not.toMatch(/[\\/]/);
    },
  );

  it('"mostrar na pasta" só mostra o arquivo; nunca o abre', () => {
    const { list, start } = setup();
    const item = new FakeItem('programa.exe');
    start(item);
    item.emit('done', {}, 'completed');
    const [entry] = list.snapshot();
    if (!entry) throw new Error('Download não entrou na lista.');
    list.showInFolder(entry.id);
    expect(shell.showItemInFolder).toHaveBeenCalledWith(join(directory, 'programa.exe'));
    expect(shell.openPath).not.toHaveBeenCalled();
  });
});

describe('download disfarçado (FEAT-105)', () => {
  it('CA-05: pausa, pergunta com o nome real e cancela se o usuário não confirmar', async () => {
    const { start, confirmRisky, list } = setup();
    const item = new FakeItem('fatura.pdf.exe');
    start(item);
    expect(item.pause).toHaveBeenCalled();
    expect(confirmRisky).toHaveBeenCalledWith('double-extension', 'fatura.pdf.exe', { id: 7 });
    await vi.waitFor(() => {
      expect(item.cancel).toHaveBeenCalled();
    });
    expect(item.resume).not.toHaveBeenCalled();
    expect(list.snapshot()).toHaveLength(1);
  });

  it('CA-05: confirmado, o download continua', async () => {
    const { start } = setup(
      false,
      vi.fn(() => Promise.resolve(true)),
    );
    const item = new FakeItem('instalador.exe', 100, 'http://example.com/instalador.exe');
    start(item);
    await vi.waitFor(() => {
      expect(item.resume).toHaveBeenCalled();
    });
    expect(item.cancel).not.toHaveBeenCalled();
  });

  it('CA-02: o caractere que inverte o texto sai do nome salvo, e o download pergunta', () => {
    const { start, confirmRisky, list } = setup();
    const item = new FakeItem('fatura\u202Efdp.exe');
    start(item);
    expect(item.savePath).toBe(join(directory, 'faturafdp.exe'));
    expect(list.snapshot()[0]?.fileName).toBe('faturafdp.exe');
    expect(confirmRisky).toHaveBeenCalledWith('hidden-direction', 'faturafdp.exe', { id: 7 });
  });

  it('o download comum não pergunta nem pausa', () => {
    const { start, confirmRisky } = setup();
    const item = new FakeItem('relatorio.pdf');
    start(item);
    expect(item.pause).not.toHaveBeenCalled();
    expect(confirmRisky).not.toHaveBeenCalled();
  });
});
