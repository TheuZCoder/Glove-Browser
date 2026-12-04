import { describe, expect, it } from 'vitest';
import { WindowNameSites } from './window-name';

describe('WindowNameSites', () => {
  it('não apaga no primeiro documento da aba', () => {
    expect(new WindowNameSites().enter(1, 'https://a.example/')).toBe(false);
  });

  it('não apaga no mesmo site, nem em outro subdomínio', () => {
    const sites = new WindowNameSites();
    sites.enter(1, 'https://a.example/');
    expect(sites.enter(1, 'https://a.example/outra')).toBe(false);
    expect(sites.enter(1, 'https://www.a.example/')).toBe(false);
  });

  it('apaga ao trocar de site, inclusive ao voltar', () => {
    const sites = new WindowNameSites();
    sites.enter(1, 'https://a.example/');
    expect(sites.enter(1, 'https://b.example/')).toBe(true);
    expect(sites.enter(1, 'https://a.example/')).toBe(true);
  });

  it('cada aba tem o seu site', () => {
    const sites = new WindowNameSites();
    sites.enter(1, 'https://a.example/');
    expect(sites.enter(2, 'https://b.example/')).toBe(false);
  });

  it('ignora endereços sem site e esquece a aba fechada', () => {
    const sites = new WindowNameSites();
    expect(sites.enter(1, 'about:blank')).toBe(false);
    sites.enter(1, 'https://a.example/');
    sites.forget(1);
    expect(sites.enter(1, 'https://b.example/')).toBe(false);
  });
});
