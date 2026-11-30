import { describe, expect, it } from 'vitest';
import { connectionDestination, connectionPurpose } from './connection-purpose';

describe('connectionPurpose (FEAT-051, ADR-0005)', () => {
  it('reconhece as listas de filtros do repositório público', () => {
    expect(
      connectionPurpose(
        'https://raw.githubusercontent.com/ghostery/adblocker/master/easylist.txt',
        'node',
        [],
      ),
    ).toBe('filter-lists');
  });

  it('FEAT-119: reconhece as listas de sites perigosos', () => {
    expect(
      connectionPurpose(
        'https://malware-filter.gitlab.io/malware-filter/phishing-filter.txt',
        'node',
        [],
      ),
    ).toBe('filter-lists');
  });

  it('reconhece uma lista que o usuário adicionou', () => {
    const url = 'https://lista.example/regras.txt';
    expect(connectionPurpose(url, 'node', [url])).toBe('custom-list');
    expect(connectionPurpose(url, 'node', [])).toBe('unexpected');
  });

  it('reconhece o feed de releases e os arquivos redirecionados, só pela sessão do updater', () => {
    const feed = 'https://github.com/TheuZCoder/Glove-Browser/releases/latest/download/latest.yml';
    expect(connectionPurpose(feed, 'updater', [])).toBe('update');
    expect(
      connectionPurpose('https://release-assets.githubusercontent.com/abc', 'updater', []),
    ).toBe('update');
    expect(connectionPurpose(feed, 'node', [])).toBe('unexpected');
  });

  it('marca como inesperado outro repositório, outro host ou HTTP sem TLS (CA-02)', () => {
    expect(connectionPurpose('https://github.com/outro/repo/x', 'updater', [])).toBe('unexpected');
    expect(connectionPurpose('https://telemetria.example/ping', 'node', [])).toBe('unexpected');
    expect(connectionPurpose('http://raw.githubusercontent.com/ghostery/x.txt', 'node', [])).toBe(
      'unexpected',
    );
    expect(connectionPurpose('não é url', 'node', [])).toBe('unexpected');
  });
});

describe('connectionDestination', () => {
  it('guarda origem e caminho, sem consulta nem fragmento (CA-03)', () => {
    expect(connectionDestination('https://a.example:8443/p/q?token=1#x')).toBe(
      'https://a.example:8443/p/q',
    );
  });

  it('corta texto que não é URL', () => {
    expect(connectionDestination('x'.repeat(300))).toHaveLength(200);
  });
});
