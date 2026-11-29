import { describe, expect, it, vi } from 'vitest';
import { MAX_CUSTOM_LISTS, MAX_CUSTOM_RULES_LENGTH } from '../../contracts/custom-filters';
import { CUSTOM_LIST_MAX_AGE_MS } from '../domain/blocker/custom-filters';
import { CustomFiltersService } from './custom-filters-service';
import type { StoredCustomFilters } from './ports';

const LIST_URL = 'https://listas.example/minha.txt';

function setup(stored: StoredCustomFilters = { rules: '', lists: [] }) {
  let time = 1_000_000;
  const engine = {
    // Para o teste, o motor não entende linhas com "?".
    invalidRules: vi.fn((lines: readonly string[]) => lines.filter((line) => line.includes('?'))),
    setCustomRules: vi.fn(),
  };
  const store = {
    load: vi.fn(() => stored),
    save: vi.fn(() => Promise.resolve()),
    // Para o teste, vale qualquer objeto com `rules` em texto.
    parse: vi.fn((raw: unknown) =>
      typeof raw === 'object' && raw !== null && 'rules' in raw && typeof raw.rules === 'string'
        ? { rules: raw.rules, lists: [] }
        : null,
    ),
  };
  const download = vi.fn<(url: string) => Promise<string>>(() =>
    Promise.resolve('! lista\n||a.example^\n||b.example^\nruim?\n'),
  );
  const logger = { warn: vi.fn(), error: vi.fn() };
  const service = new CustomFiltersService({ engine, store, download, logger, now: () => time });
  service.load();
  return { service, engine, store, download, logger, advance: (ms: number) => (time += ms) };
}

describe('CustomFiltersService', () => {
  it('restaura regras de um backup, passa ao motor e grava; recusa as que o motor não entende', async () => {
    const { service, engine, store } = setup();
    await service.restore({ rules: '||z.example^' });
    expect(service.stored()).toEqual({ rules: '||z.example^', lists: [] });
    expect(engine.setCustomRules).toHaveBeenLastCalledWith(['||z.example^']);
    expect(store.save).toHaveBeenCalledOnce();
    await expect(service.restore({ rules: 'ruim?' })).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    await expect(service.restore('lixo')).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(service.stored().rules).toBe('||z.example^');
  });

  it('carrega o que ficou salvo e passa regras e listas ao motor', () => {
    const { engine } = setup({
      rules: '||x.example^',
      lists: [
        { url: LIST_URL, text: '||y.example^', ruleCount: 1, updatedAt: 0, updateFailed: false },
      ],
    });
    expect(engine.setCustomRules).toHaveBeenLastCalledWith(['||x.example^', '||y.example^']);
  });

  it('salva regras válidas e as aplica na hora', async () => {
    const { service, engine, store } = setup();
    const result = await service.setRules('! minhas\n||ads.example^\nexample.com##.banner');
    expect(result).toMatchObject({ ruleCount: 2 });
    expect(engine.setCustomRules).toHaveBeenLastCalledWith([
      '||ads.example^',
      'example.com##.banner',
    ]);
    expect(store.save).toHaveBeenCalledOnce();
  });

  it('recusa o texto com regra inválida, diz qual é e não muda nada', async () => {
    const { service, engine, store } = setup();
    await expect(service.setRules('||ok.example^\nerrada?')).rejects.toMatchObject({
      code: 'INVALID_INPUT',
      message: expect.stringContaining('errada?') as string,
    });
    expect(store.save).not.toHaveBeenCalled();
    expect(engine.setCustomRules).toHaveBeenCalledTimes(1);
  });

  it('adiciona uma lista: baixa, conta só as regras entendidas e aplica', async () => {
    const { service, engine, download } = setup();
    const result = await service.addList(` ${LIST_URL} `);
    expect(download).toHaveBeenCalledWith(LIST_URL);
    expect(result.lists).toEqual([
      {
        url: LIST_URL,
        ruleCount: 2,
        updatedAt: new Date(1_000_000).toISOString(),
        updateFailed: false,
      },
    ]);
    expect(engine.setCustomRules).toHaveBeenLastCalledWith([
      '||a.example^',
      '||b.example^',
      'ruim?',
    ]);
  });

  it.each([
    ['http://listas.example/l.txt', 'https://'],
    ['ftp://x', 'https://'],
  ])('recusa o endereço %s', async (url, message) => {
    const { service, download } = setup();
    await expect(service.addList(url)).rejects.toThrow(message);
    expect(download).not.toHaveBeenCalled();
  });

  it('recusa a lista que não baixa ou não tem regras', async () => {
    const { service, download } = setup();
    download.mockRejectedValueOnce(new Error('404'));
    await expect(service.addList(LIST_URL)).rejects.toThrow('Não deu para baixar');
    download.mockResolvedValueOnce('<html>página</html>?');
    await expect(service.addList(LIST_URL)).rejects.toThrow('não tem regras');
  });

  it('remove a lista e tira as regras dela do motor', async () => {
    const { service, engine } = setup();
    await service.addList(LIST_URL);
    const result = await service.removeList(LIST_URL);
    expect(result.lists).toEqual([]);
    expect(engine.setCustomRules).toHaveBeenLastCalledWith([]);
  });

  it('atualiza a lista depois de um dia; se falhar, mantém as regras e avisa sem o endereço', async () => {
    const { service, download, advance, logger, engine } = setup();
    await service.addList(LIST_URL);
    await service.refreshIfDue();
    expect(download).toHaveBeenCalledTimes(1);

    advance(CUSTOM_LIST_MAX_AGE_MS);
    download.mockRejectedValueOnce(new Error(`${LIST_URL} 500`));
    await service.refreshIfDue();
    expect(service.get().lists[0]).toMatchObject({ updateFailed: true, ruleCount: 2 });
    expect(engine.setCustomRules).toHaveBeenLastCalledWith([
      '||a.example^',
      '||b.example^',
      'ruim?',
    ]);
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('listas.example');
  });

  it('falha ao gravar: vale nesta sessão e avisa', async () => {
    const { service, store, engine } = setup();
    store.save.mockRejectedValueOnce(new Error('disco cheio'));
    await expect(service.setRules('||a.example^')).rejects.toMatchObject({
      code: 'PREFERENCES_WRITE_FAILED',
    });
    expect(engine.setCustomRules).toHaveBeenLastCalledWith(['||a.example^']);
  });

  it('recusa texto acima do tamanho máximo sem consultar o motor', async () => {
    const { service, engine, store } = setup();
    await expect(service.setRules('a'.repeat(MAX_CUSTOM_RULES_LENGTH + 1))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    expect(engine.invalidRules).not.toHaveBeenCalled();
    expect(store.save).not.toHaveBeenCalled();
  });

  it('com muitas regras inválidas, mostra as três primeiras e conta o resto', async () => {
    const { service } = setup();
    await expect(service.setRules('a?\nb?\nc?\nd?\ne?')).rejects.toThrow(
      'Regra que o bloqueador não entende: a?, b?, c? e mais 2.',
    );
  });

  it('adicionar a mesma lista de novo não baixa nem duplica', async () => {
    const { service, download } = setup();
    await service.addList(LIST_URL);
    const result = await service.addList(` ${LIST_URL}`);
    expect(download).toHaveBeenCalledOnce();
    expect(result.lists).toHaveLength(1);
  });

  it(`aceita no máximo ${String(MAX_CUSTOM_LISTS)} listas, sem baixar a que passa do limite`, async () => {
    const { service, download } = setup();
    for (let index = 0; index < MAX_CUSTOM_LISTS; index += 1) {
      await service.addList(`https://listas.example/${String(index)}.txt`);
    }
    await expect(service.addList('https://listas.example/extra.txt')).rejects.toThrow('No máximo');
    expect(download).toHaveBeenCalledTimes(MAX_CUSTOM_LISTS);
  });

  it('página HTML no lugar da lista não vira regra', async () => {
    const { service, download, engine } = setup();
    download.mockResolvedValueOnce('  <!doctype html>\n<p>||tudo^</p>');
    await expect(service.addList(LIST_URL)).rejects.toThrow('não tem regras');
    expect(engine.setCustomRules).toHaveBeenCalledTimes(1);
  });

  it('a lista removida durante a atualização continua removida', async () => {
    const { service, download, advance } = setup();
    await service.addList(LIST_URL);
    advance(CUSTOM_LIST_MAX_AGE_MS);
    let finish: (text: string) => void = () => undefined;
    download.mockReturnValueOnce(
      new Promise<string>((resolve) => {
        finish = resolve;
      }),
    );
    const refreshing = service.refreshIfDue();
    await service.removeList(LIST_URL);
    finish('||nova.example^');
    await refreshing;
    expect(service.get().lists).toEqual([]);
  });

  it('atualiza só as listas vencidas', async () => {
    const { service, download, advance } = setup();
    await service.addList(LIST_URL);
    advance(CUSTOM_LIST_MAX_AGE_MS - 1);
    await service.addList('https://listas.example/nova.txt');
    advance(1);
    download.mockClear();
    await service.refreshIfDue();
    expect(download.mock.calls).toEqual([[LIST_URL]]);
  });
});
