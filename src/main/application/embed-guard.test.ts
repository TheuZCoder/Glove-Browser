import { describe, expect, it, vi } from 'vitest';
import { EmbedGuard } from './embed-guard';

const VIDEO = 'https://www.youtube.com/embed/abc';
const frame = (url: string, resourceType = 'subFrame') => ({ webContentsId: 7, url, resourceType });

function setup({
  protects = true,
  pageUrl = 'https://news.example/a',
}: { protects?: boolean; pageUrl?: string | null } = {}) {
  const notify = vi.fn();
  const guard = new EmbedGuard({ protects: () => protects, pageUrlOf: () => pageUrl, notify });
  return { guard, notify };
}

describe('EmbedGuard (FEAT-121)', () => {
  it('CA-01: para o quadro do serviço e conta à página o que pôr no lugar', () => {
    const { guard, notify } = setup();
    expect(guard.inspect(frame(VIDEO))).toBe(true);
    expect(notify).toHaveBeenCalledWith(7, {
      url: VIDEO,
      label: 'Carregar vídeo do YouTube',
      service: 'YouTube',
    });
  });

  it('deixa passar a página, outros quadros e outros tipos de pedido', () => {
    const { guard } = setup();
    expect(guard.inspect(frame(VIDEO, 'mainFrame'))).toBe(false);
    expect(guard.inspect(frame(VIDEO, 'script'))).toBe(false);
    expect(guard.inspect(frame('https://ads.example/frame'))).toBe(false);
    expect(guard.inspect({ url: VIDEO, resourceType: 'subFrame' })).toBe(false);
  });

  it('CA-03: o clique libera o endereço nesta página, mesmo que vire HTTPS', () => {
    const { guard } = setup();
    const insecure = VIDEO.replace('https:', 'http:');
    expect(guard.allow(7, insecure)).toBe(true);
    expect(guard.inspect(frame(insecure))).toBe(false);
    expect(guard.inspect(frame(VIDEO))).toBe(false);
    expect(guard.inspect(frame('https://www.youtube.com/embed/outro'))).toBe(true);
    // Outra página na aba: a liberação acaba.
    expect(guard.inspect(frame('https://news.example/b', 'mainFrame'))).toBe(false);
    expect(guard.inspect(frame(VIDEO))).toBe(true);
  });

  it('a página não libera o que não é da lista nem endereço enorme', () => {
    const { guard } = setup();
    expect(guard.allow(7, 'https://ads.example/frame')).toBe(false);
    expect(guard.allow(7, `${VIDEO}?${'x'.repeat(5000)}`)).toBe(false);
  });

  it('CA-04: sem proteção na página, o quadro carrega', () => {
    expect(setup({ protects: false }).guard.inspect(frame(VIDEO))).toBe(false);
  });

  it('o próprio site do serviço carrega os seus', () => {
    expect(setup({ pageUrl: 'https://m.youtube.com/' }).guard.inspect(frame(VIDEO))).toBe(false);
  });

  it('conteúdo que já fechou não para nada', () => {
    expect(setup({ pageUrl: null }).guard.inspect(frame(VIDEO))).toBe(false);
  });

  it('esquecer o conteúdo tira as liberações', () => {
    const { guard } = setup();
    guard.allow(7, VIDEO);
    guard.forget(7);
    expect(guard.inspect(frame(VIDEO))).toBe(true);
  });
});
