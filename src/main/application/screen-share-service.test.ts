import { describe, expect, it, vi } from 'vitest';
import type { ScreenShareSource } from '../../contracts/screen-share';
import { ScreenShareService } from './screen-share-service';

const SCREEN: ScreenShareSource = {
  id: 'screen:0:0',
  name: 'Tela inteira',
  kind: 'screen',
  thumbnail: '',
};
const GAME: ScreenShareSource = { id: 'window:42:0', name: 'Jogo', kind: 'window', thumbnail: '' };
const TAB = 7;

function setup(supportsSystemAudio = true) {
  const onChange = vi.fn();
  const onStarted = vi.fn();
  const listSources = vi.fn(() => Promise.resolve([SCREEN, GAME]));
  const service = new ScreenShareService({
    listSources,
    supportsSystemAudio,
    onChange,
    onStarted,
  });
  const ask = (audioRequested = false) => {
    const result = service.request({ contentsId: TAB, site: 'discord.com', audioRequested });
    const prompt = service.promptFor(TAB);
    if (!prompt) throw new Error('O pedido não abriu o diálogo.');
    return { result, prompt };
  };
  return { service, ask, onChange, onStarted, listSources };
}

describe('ScreenShareService (FEAT-160)', () => {
  it('CA-01: pergunta, só lê as janelas com o diálogo aberto e entrega a escolhida', async () => {
    const { service, ask, onStarted, listSources } = setup();
    expect(listSources).not.toHaveBeenCalled();
    const { result, prompt } = ask();
    expect(prompt).toMatchObject({ site: 'discord.com', canShareAudio: false });
    await expect(service.sources(prompt.id)).resolves.toEqual([SCREEN, GAME]);
    service.answer(prompt.id, GAME.id, true);
    await expect(result).resolves.toEqual({ source: GAME, audio: false });
    expect(onStarted).toHaveBeenCalledWith(TAB, 'discord.com');
    expect(service.promptFor(TAB)).toBeNull();
  });

  it('CA-02: cancelar, id fora da lista ou trocar de página negam', async () => {
    const { service, ask, onStarted } = setup();
    let { result, prompt } = ask();
    service.answer(prompt.id, null, false);
    await expect(result).resolves.toBeNull();

    ({ result, prompt } = ask());
    await service.sources(prompt.id);
    service.answer(prompt.id, 'screen:9:9', false);
    await expect(result).resolves.toBeNull();

    ({ result } = ask());
    service.resetTab(TAB);
    await expect(result).resolves.toBeNull();
    expect(onStarted).not.toHaveBeenCalled();
  });

  it('CA-03: nunca lembra: o pedido seguinte pergunta de novo', async () => {
    const { service, ask } = setup();
    const first = ask();
    await service.sources(first.prompt.id);
    service.answer(first.prompt.id, SCREEN.id, false);
    await first.result;
    expect(ask().prompt.id).not.toBe(first.prompt.id);
  });

  it('CA-04: o som do computador só vai se a página pediu e o sistema deixa', async () => {
    const { service, ask } = setup(true);
    const { result, prompt } = ask(true);
    expect(prompt.canShareAudio).toBe(true);
    await service.sources(prompt.id);
    service.answer(prompt.id, SCREEN.id, true);
    await expect(result).resolves.toEqual({ source: SCREEN, audio: true });

    const linux = setup(false);
    expect(linux.ask(true).prompt.canShareAudio).toBe(false);
  });

  it('um segundo pedido com o diálogo aberto é negado', async () => {
    const { service, ask } = setup();
    ask();
    await expect(
      service.request({ contentsId: TAB, site: 'discord.com', audioRequested: false }),
    ).resolves.toBeNull();
  });

  it('o pedido que acabou enquanto o sistema lia as janelas não recebe a lista', async () => {
    const { service, ask, listSources } = setup();
    let release: (sources: ScreenShareSource[]) => void = () => undefined;
    listSources.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    const { prompt } = ask();
    const reading = service.sources(prompt.id);
    service.resetTab(TAB);
    release([SCREEN]);
    await expect(reading).resolves.toEqual([]);
  });
});
