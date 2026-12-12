import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HISTORY_PAGE_SIZE } from '../../../contracts/history';
import type { Logger } from '../../application/ports';
import { HISTORY_RETENTION_MS } from '../../domain/history';
import { SqliteHistoryRepository } from './sqlite-history-repository';

const NOW = Date.UTC(2026, 10, 21, 12);
const HOUR = 60 * 60 * 1000;

describe('SqliteHistoryRepository', () => {
  let directory: string;
  let path: string;
  let logger: Logger;
  const opened: SqliteHistoryRepository[] = [];

  const open = (now = NOW) => {
    const repository = new SqliteHistoryRepository({ path, logger, now: () => now });
    opened.push(repository);
    return repository;
  };

  beforeEach(async () => {
    directory = await fs.mkdtemp(join(tmpdir(), 'glove-history-'));
    path = join(directory, 'perfil', 'history.sqlite');
    logger = { warn: vi.fn(), error: vi.fn() };
  });

  afterEach(async () => {
    for (const repository of opened.splice(0)) repository.close();
    await fs.rm(directory, { recursive: true, force: true });
  });

  it('grava visitas e devolve da mais recente para a mais antiga, sem erros (CA-01)', () => {
    const history = open();
    history.recordVisit('https://a.example/', NOW - 2 * HOUR);
    history.recordVisit('https://b.example/', NOW - HOUR);
    history.updateTitle('https://a.example/', 'Página A');

    expect(history.search({ query: '', before: null })).toEqual({
      entries: [
        { id: 2, url: 'https://b.example/', title: '', visitedAt: NOW - HOUR },
        { id: 1, url: 'https://a.example/', title: 'Página A', visitedAt: NOW - 2 * HOUR },
      ],
      hasMore: false,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('a mesma URL vira uma entrada só, com a última visita e o título mantido', () => {
    const history = open();
    history.recordVisit('https://a.example/', NOW - 2 * HOUR);
    history.updateTitle('https://a.example/', 'A');
    history.recordVisit('https://a.example/', NOW - HOUR);

    expect(history.search({ query: '', before: null }).entries).toEqual([
      { id: 1, url: 'https://a.example/', title: 'A', visitedAt: NOW - HOUR },
    ]);
  });

  it('continua lá depois de fechar e abrir de novo', () => {
    const first = open();
    first.recordVisit('https://a.example/', NOW);
    first.close();

    expect(
      open()
        .search({ query: '', before: null })
        .entries.map(({ url }) => url),
    ).toEqual(['https://a.example/']);
  });

  it('busca no endereço e no título, com todas as palavras, sem curingas (CA-02)', () => {
    const history = open();
    history.recordVisit('https://gatos.example/pretos', NOW - 3);
    history.updateTitle('https://gatos.example/pretos', 'Gatos pretos');
    history.recordVisit('https://caes.example/', NOW - 2);
    history.updateTitle('https://caes.example/', 'Cães e GATOS');
    history.recordVisit('https://site.example/100%_real', NOW - 1);

    const urls = (query: string) =>
      history.search({ query, before: null }).entries.map(({ url }) => url);
    expect(urls('gatos')).toEqual(['https://caes.example/', 'https://gatos.example/pretos']);
    expect(urls('  gatos   pretos ')).toEqual(['https://gatos.example/pretos']);
    expect(urls('caes.example')).toEqual(['https://caes.example/']);
    expect(urls('%')).toEqual(['https://site.example/100%_real']);
    expect(urls('_')).toEqual(['https://site.example/100%_real']);
    expect(urls('nada disso')).toEqual([]);
  });

  it('FEAT-156 CA-01/CA-02: filtra pelo site, com subdomínios, e junta com o texto', () => {
    const history = open();
    history.recordVisit('https://a.test/', NOW - 5);
    history.recordVisit('https://www.a.test/gatos', NOW - 4);
    history.recordVisit('https://docs.a.test/caes', NOW - 3);
    history.recordVisit('https://b.test/?ir=https://a.test/', NOW - 2);
    history.recordVisit('https://notaa.test/gatos', NOW - 1);

    const urls = (query: string, site: string | null) =>
      history.search({ query, before: null, site }).entries.map(({ url }) => url);
    expect(urls('', 'a.test')).toEqual([
      'https://docs.a.test/caes',
      'https://www.a.test/gatos',
      'https://a.test/',
    ]);
    expect(urls('gatos', 'a.test')).toEqual(['https://www.a.test/gatos']);
    expect(urls('', 'c.test')).toEqual([]);
    expect(urls('', null)).toHaveLength(5);
  });

  it('pagina pelo horário da visita', () => {
    const history = open();
    for (let index = 0; index < HISTORY_PAGE_SIZE + 5; index++) {
      history.recordVisit(`https://site.example/${String(index)}`, NOW - index);
    }

    const first = history.search({ query: '', before: null });
    expect(first.entries).toHaveLength(HISTORY_PAGE_SIZE);
    expect(first.hasMore).toBe(true);

    const last = first.entries.at(-1);
    const second = history.search({ query: '', before: last?.visitedAt ?? null });
    expect(second.entries).toHaveLength(5);
    expect(second.hasMore).toBe(false);
  });

  it('sugere as páginas mais visitadas que têm todas as palavras (FEAT-021)', () => {
    const history = open();
    history.recordVisit('https://gatos.example/', NOW - 3);
    history.recordVisit('https://gatos.example/', NOW - 2);
    history.recordVisit('https://gatos.example/pretos', NOW - 1);
    history.updateTitle('https://gatos.example/pretos', 'Gatos pretos');
    history.recordVisit('https://caes.example/', NOW);

    expect(history.suggest('gatos', 5).map(({ url }) => url)).toEqual([
      'https://gatos.example/',
      'https://gatos.example/pretos',
    ]);
    expect(history.suggest('gatos pretos', 5)).toEqual([
      { url: 'https://gatos.example/pretos', title: 'Gatos pretos' },
    ]);
    expect(history.suggest('gatos', 1)).toHaveLength(1);
    expect(history.suggest('  ', 5)).toEqual([]);
  });

  it('apaga um item ou tudo (CA-04)', () => {
    const history = open();
    history.recordVisit('https://a.example/', NOW - 1);
    history.recordVisit('https://b.example/', NOW);
    const [b] = history.search({ query: '', before: null }).entries;
    if (!b) throw new Error('faltou a entrada');

    history.remove(b.id);
    expect(history.search({ query: '', before: null }).entries.map(({ url }) => url)).toEqual([
      'https://a.example/',
    ]);

    history.clear();
    expect(history.search({ query: '', before: null }).entries).toEqual([]);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('apaga por período e por site, com o site da regra do bloqueador (FEAT-023)', () => {
    const history = open();
    history.recordVisit('https://velho.gatos.example/', NOW - 3 * HOUR);
    history.recordVisit('https://www.gatos.example/novo', NOW - 1);
    history.recordVisit('https://caes.example/', NOW - 2);
    history.recordVisit('https://caes.example/velho', NOW - 3 * HOUR);
    const urls = () => history.search({ query: '', before: null }).entries.map(({ url }) => url);

    expect(history.originsOf('gatos.example', 10).sort()).toEqual([
      'https://velho.gatos.example',
      'https://www.gatos.example',
    ]);
    expect(history.originsOf('gatos.example', 1)).toHaveLength(1);

    history.removeMatching({ since: NOW - HOUR, site: 'gatos.example' });
    expect(urls()).toEqual([
      'https://caes.example/',
      'https://caes.example/velho',
      'https://velho.gatos.example/',
    ]);

    history.removeMatching({ since: null, site: 'gatos.example' });
    expect(urls()).toEqual(['https://caes.example/', 'https://caes.example/velho']);

    history.removeMatching({ since: NOW - HOUR, site: null });
    expect(urls()).toEqual(['https://caes.example/velho']);

    history.removeMatching({ since: null, site: null });
    expect(urls()).toEqual([]);
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('esquece o que passou do prazo ao abrir (CA-05)', () => {
    const first = open();
    first.recordVisit('https://velho.example/', NOW - HISTORY_RETENTION_MS - 1);
    first.recordVisit('https://novo.example/', NOW - HOUR);
    first.close();

    expect(
      open()
        .search({ query: '', before: null })
        .entries.map(({ url }) => url),
    ).toEqual(['https://novo.example/']);
  });

  it('sem conseguir abrir o arquivo, registra o erro e segue sem histórico (CA-06)', async () => {
    // Uma pasta no lugar do arquivo impede o SQLite de abrir.
    await fs.mkdir(path, { recursive: true });
    const history = open();

    expect(logger.error).toHaveBeenCalledOnce();
    expect(() => {
      history.recordVisit('https://a.example/', NOW);
      history.updateTitle('https://a.example/', 'A');
      history.remove(1);
      history.clear();
    }).not.toThrow();
    expect(history.search({ query: '', before: null })).toEqual({ entries: [], hasMore: false });
  });

  it('arquivo corrompido não derruba o navegador: registra e segue sem histórico', async () => {
    await fs.mkdir(join(directory, 'perfil'));
    await fs.writeFile(path, 'isto não é um banco SQLite '.repeat(200));
    const history = open();
    expect(logger.error).toHaveBeenCalledOnce();
    history.recordVisit('https://a.example/', NOW);
    expect(history.search({ query: '', before: null })).toEqual({ entries: [], hasMore: false });
    expect(history.suggest('a', 5)).toEqual([]);
    expect(history.originsOf('a.example', 5)).toEqual([]);
  });

  it('depois de fechar, gravar e ler não fazem nada e não lançam', () => {
    const history = open();
    history.recordVisit('https://a.example/', NOW);
    history.close();
    expect(() => {
      history.recordVisit('https://b.example/', NOW);
      history.updateTitle('https://a.example/', 'A');
      history.removeMatching({ since: NOW - HOUR, site: null });
      history.close();
    }).not.toThrow();
    expect(history.search({ query: '', before: null }).entries).toEqual([]);
    expect(logger.error).not.toHaveBeenCalled();
    // O que foi gravado antes de fechar continua no disco.
    expect(open().search({ query: '', before: null }).entries).toHaveLength(1);
  });

  it('texto com aspas e comandos SQL é só texto na busca', () => {
    const history = open();
    history.recordVisit("https://a.example/?q=';DROP TABLE pages;--", NOW);
    expect(history.search({ query: "';DROP TABLE pages;--", before: null }).entries).toHaveLength(
      1,
    );
    expect(history.suggest('" OR 1=1 --', 5)).toEqual([]);
    expect(history.search({ query: '', before: null }).entries).toHaveLength(1);
  });

  it('origens de um site param no limite pedido', () => {
    const history = open();
    for (const host of ['a', 'b', 'c']) {
      history.recordVisit(`https://${host}.gatos.example/`, NOW);
    }
    expect(history.originsOf('gatos.example', 2)).toHaveLength(2);
  });

  describe('mais visitados (FEAT-096)', () => {
    it('soma as visitas por site e abre na origem da página mais visitada', () => {
      const history = open();
      for (let visit = 0; visit < 3; visit += 1) {
        history.recordVisit('https://www.video.example/assistir?v=1', NOW - HOUR);
      }
      history.recordVisit('https://m.video.example/', NOW - HOUR);
      history.recordVisit('https://news.example/a', NOW - HOUR);
      history.recordVisit('https://news.example/b', NOW - HOUR);
      history.recordVisit('glove://settings', NOW - HOUR);
      expect(history.topSites(NOW - 24 * HOUR, 8)).toEqual([
        { site: 'video.example', url: 'https://www.video.example/' },
        { site: 'news.example', url: 'https://news.example/' },
      ]);
    });

    it('só conta visitas desde a data pedida e respeita o limite', () => {
      const history = open();
      history.recordVisit('https://velho.example/', NOW - 48 * HOUR);
      history.recordVisit('https://a.example/', NOW - HOUR);
      history.recordVisit('https://b.example/', NOW - HOUR);
      expect(history.topSites(NOW - 24 * HOUR, 1)).toHaveLength(1);
      expect(history.topSites(NOW - 24 * HOUR, 8).map(({ site }) => site)).not.toContain(
        'velho.example',
      );
    });

    it('o site tirado some da lista, mas o histórico dele fica; limpar tudo zera a lista', () => {
      const history = open();
      history.recordVisit('https://a.example/', NOW - HOUR);
      history.hideTopSite('a.example');
      history.hideTopSite('a.example');
      expect(history.topSites(0, 8)).toEqual([]);
      expect(history.search({ query: '', before: null }).entries).toHaveLength(1);

      history.clear();
      history.recordVisit('https://a.example/', NOW - HOUR);
      expect(history.topSites(0, 8)).toEqual([{ site: 'a.example', url: 'https://a.example/' }]);
      expect(logger.error).not.toHaveBeenCalled();
    });
  });
});
