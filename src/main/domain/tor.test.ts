import { describe, expect, it } from 'vitest';
import { bootstrapProgress, torArguments, torExecutableName } from './tor';

describe('tor (FEAT-035)', () => {
  it('usa o executável do sistema', () => {
    expect(torExecutableName('win32')).toBe('tor.exe');
    expect(torExecutableName('linux')).toBe('tor');
  });

  it('escuta só em 127.0.0.1, isola por site e morre junto com o Glove', () => {
    const args = torArguments({
      dataDirectory: '/tmp/glove-tor-x',
      socksPort: 9150,
      geoipDirectory: '/opt/glove/resources/tor/data',
      ownerPid: 42,
    });
    expect(args).toEqual(
      expect.arrayContaining([
        '127.0.0.1:9150 IsolateDestAddr',
        '__OwningControllerProcess',
        '42',
        '/opt/glove/resources/tor/data/geoip6',
      ]),
    );
    expect(args[args.indexOf('--ControlPort') + 1]).toBe('0');
    expect(args[args.indexOf('-f') + 1]).toBe('-');
  });

  it('monta o caminho do GeoIP no Windows e o omite sem pasta', () => {
    const windows = torArguments({
      dataDirectory: 'C:\\Temp\\t',
      socksPort: 1,
      geoipDirectory: 'C:\\Glove\\tor\\data',
      ownerPid: 1,
    });
    expect(windows).toContain('C:\\Glove\\tor\\data\\geoip');
    const bare = torArguments({
      dataDirectory: '/t',
      socksPort: 1,
      geoipDirectory: null,
      ownerPid: 1,
    });
    expect(bare).not.toContain('--GeoIPFile');
  });

  it.each([
    ['Nov 23 12:00:00.000 [notice] Bootstrapped 45% (requesting_descriptors): Asking', 45],
    ['[notice] Bootstrapped 100% (done): Done', 100],
    ['[notice] Opening Socks listener on 127.0.0.1:9150', null],
    ['Bootstrapped 900%', null],
  ])('lê o progresso de %j', (line, expected) => {
    expect(bootstrapProgress(line)).toBe(expected);
  });
});
