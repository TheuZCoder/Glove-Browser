import { describe, expect, it } from 'vitest';
import { toggledVault, vaultBlocks } from './vault';

describe('modo cofre', () => {
  it('CA-01: corta todo pedido a outro site, inclusive subdomínio de outro domínio e websocket', () => {
    expect(vaultBlocks('banco.test', 'https://cdn.analytics.test/a.js', 'script')).toBe(true);
    expect(vaultBlocks('banco.test', 'wss://chat.terceiro.test/', 'webSocket')).toBe(true);
    expect(vaultBlocks('banco.test', 'https://frame.terceiro.test/', 'subFrame')).toBe(true);
  });

  it('CA-01: o próprio site, os subdomínios dele e sair da página passam', () => {
    expect(vaultBlocks('banco.test', 'https://banco.test/app.js', 'script')).toBe(false);
    expect(vaultBlocks('banco.test', 'https://static.banco.test/a.css', 'stylesheet')).toBe(false);
    expect(vaultBlocks('banco.test', 'wss://ws.banco.test/', 'webSocket')).toBe(false);
    expect(vaultBlocks('banco.test', 'https://outro.test/', 'mainFrame')).toBe(false);
  });

  it('liga e desliga o site na lista', () => {
    expect(toggledVault([], 'banco.test')).toEqual(['banco.test']);
    expect(toggledVault(['banco.test', 'saude.test'], 'banco.test')).toEqual(['saude.test']);
  });
});
