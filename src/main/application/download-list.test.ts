import { describe, expect, it, vi } from 'vitest';
import { DownloadList, MAX_DOWNLOADS, type DownloadHandle } from './download-list';

function handle(canResume = false): DownloadHandle {
  return {
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(),
    canResume: vi.fn(() => canResume),
    showInFolder: vi.fn(),
  };
}

const running = { receivedBytes: 10, totalBytes: 100, paused: false, interrupted: false };

function setup() {
  const onChange = vi.fn();
  return { list: new DownloadList(onChange), onChange };
}

describe('DownloadList (RF-DAT-03)', () => {
  it('mostra o download novo no topo, com nome e tamanho', () => {
    const { list, onChange } = setup();
    list.add(handle(), 'a.pdf', 100);
    const id = list.add(handle(), 'b.zip', -1);
    expect(list.snapshot()).toEqual([
      {
        id,
        fileName: 'b.zip',
        state: 'progressing',
        receivedBytes: 0,
        totalBytes: 0,
        canResume: false,
      },
      expect.objectContaining({ fileName: 'a.pdf', totalBytes: 100 }),
    ]);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('acompanha progresso, pausa e interrupção', () => {
    const { list } = setup();
    const resumable = handle(true);
    const id = list.add(resumable, 'a.pdf', 100);
    list.progress(id, running);
    expect(list.snapshot()[0]).toMatchObject({ state: 'progressing', receivedBytes: 10 });
    list.progress(id, { ...running, paused: true });
    expect(list.snapshot()[0]?.state).toBe('paused');
    list.progress(id, { ...running, interrupted: true });
    expect(list.snapshot()[0]).toMatchObject({ state: 'interrupted', canResume: true });
  });

  it('pausar, continuar e cancelar só valem no estado certo', () => {
    const { list } = setup();
    const download = handle();
    const id = list.add(download, 'a.pdf', 100);
    list.resume(id);
    expect(download.resume).not.toHaveBeenCalled();
    list.pause(id);
    expect(download.pause).toHaveBeenCalledOnce();
    list.progress(id, { ...running, paused: true });
    list.resume(id);
    expect(download.resume).toHaveBeenCalledOnce();
    list.finish(id, 'completed', 100);
    list.cancel(id);
    list.pause(id);
    expect(download.cancel).not.toHaveBeenCalled();
    expect(download.pause).toHaveBeenCalledOnce();
  });

  it('interrompido sem como continuar não retoma', () => {
    const { list } = setup();
    const download = handle(false);
    const id = list.add(download, 'a.pdf', 100);
    list.progress(id, { ...running, interrupted: true });
    list.resume(id);
    expect(download.resume).not.toHaveBeenCalled();
  });

  it('mostra na pasta só o que terminou, e nunca abre o arquivo', () => {
    const { list } = setup();
    const download = handle();
    const id = list.add(download, 'a.exe', 100);
    list.showInFolder(id);
    expect(download.showInFolder).not.toHaveBeenCalled();
    list.finish(id, 'completed', 100);
    list.showInFolder(id);
    expect(download.showInFolder).toHaveBeenCalledOnce();
    expect(list.snapshot()[0]).toMatchObject({ state: 'completed', receivedBytes: 100 });
  });

  it('progresso depois do fim é ignorado', () => {
    const { list } = setup();
    const id = list.add(handle(), 'a.pdf', 100);
    list.finish(id, 'cancelled');
    list.progress(id, running);
    expect(list.snapshot()[0]?.state).toBe('cancelled');
  });

  it('troca o nome quando o usuário escolhe outro no "salvar como"', () => {
    const { list } = setup();
    const id = list.add(handle(), 'a.pdf', 100);
    list.progress(id, { ...running, fileName: 'contrato.pdf' });
    expect(list.snapshot()[0]?.fileName).toBe('contrato.pdf');
  });

  it('progresso só em bytes vai à UI sem pressa; mudança de estado vai na hora', () => {
    const { list, onChange } = setup();
    const id = list.add(handle(), 'a.pdf', 100);
    onChange.mockClear();
    list.progress(id, { ...running, receivedBytes: 10 });
    list.progress(id, { ...running, receivedBytes: 20, paused: true });
    expect(onChange.mock.calls).toEqual([['background'], []]);
  });

  it('remove sem rastro quando o "salvar como" foi cancelado', () => {
    const { list, onChange } = setup();
    const id = list.add(handle(), 'a.pdf', 100);
    onChange.mockClear();
    list.remove(id);
    expect(list.snapshot()).toEqual([]);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it('limpar tira só os terminados', () => {
    const { list } = setup();
    const done = list.add(handle(), 'a.pdf', 1);
    list.add(handle(), 'b.pdf', 1);
    list.finish(done, 'completed');
    list.clearFinished();
    expect(list.snapshot().map((item) => item.fileName)).toEqual(['b.pdf']);
  });

  it('modo jogo: pausa só o que está baixando e devolve quais pausou (FEAT-151)', () => {
    const { list } = setup();
    const downloading = handle();
    const done = handle();
    const first = list.add(downloading, 'a.zip', 100);
    const second = list.add(done, 'b.zip', 100);
    list.finish(second, 'completed');
    expect(list.pauseAll()).toEqual([first]);
    expect(downloading.pause).toHaveBeenCalledOnce();
    expect(done.pause).not.toHaveBeenCalled();
  });

  it('fechar a janela privada cancela o que baixa e esvazia a lista', () => {
    const { list } = setup();
    const active = handle();
    const finished = handle();
    list.add(active, 'a.pdf', 1);
    list.finish(list.add(finished, 'b.pdf', 1), 'completed');
    list.cancelAll();
    expect(active.cancel).toHaveBeenCalledOnce();
    expect(finished.cancel).not.toHaveBeenCalled();
    expect(list.snapshot()).toEqual([]);
  });

  it('acima do limite, os terminados mais antigos saem primeiro', () => {
    const { list } = setup();
    const first = list.add(handle(), 'antigo.pdf', 1);
    list.finish(first, 'completed');
    for (let index = 0; index < MAX_DOWNLOADS; index++)
      list.add(handle(), `${String(index)}.pdf`, 1);
    expect(list.snapshot()).toHaveLength(MAX_DOWNLOADS);
    expect(list.snapshot().some((item) => item.fileName === 'antigo.pdf')).toBe(false);
  });
});
