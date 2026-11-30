import { describe, expect, it } from 'vitest';
import { setup } from './tab-manager.fixtures';

/** FEAT-125: o vídeo numa janelinha flutuante, pelo botão, pelo atalho e sozinho. */
async function videoTab(autoMiniPlayer = true) {
  let time = 0;
  const context = setup({ now: () => time, autoMiniPlayer: () => autoMiniPlayer });
  context.manager.open('https://video.test/');
  await Promise.resolve();
  context.manager.open('https://b.test/');
  await Promise.resolve();
  for (const view of context.surface.views) view.events.onLoadingStopped();
  const ids = context.manager.snapshot().map(({ id }) => id);
  const [videoId = -1, otherId = -1] = ids;
  context.manager.activate(videoId);
  const video = context.surface.view(0);
  video.events.onMiniPlayerChanged('available');
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const advance = (ms: number) => (time += ms);
  return { ...context, video, other: context.surface.view(1), videoId, otherId, settle, advance };
}

describe('TabManager: modo mini (FEAT-125)', () => {
  it('CA-01: a UI sabe quando há vídeo tocando e quando ele flutua', async () => {
    const { manager, video } = await videoTab();
    expect(manager.snapshot()[0]?.miniPlayer).toBe('available');
    video.events.onMiniPlayerChanged('open');
    expect(manager.snapshot()[0]?.miniPlayer).toBe('open');
    video.events.onMiniPlayerChanged('none');
    expect(manager.snapshot()[0]?.miniPlayer).toBe('none');
  });

  it('CA-02: o botão e o atalho abrem e fecham o modo mini da aba ativa', async () => {
    const { manager, video } = await videoTab();
    await manager.miniPlayers.toggle();
    expect(video.openMiniPlayer).toHaveBeenCalledOnce();
    expect(manager.snapshot()[0]?.miniPlayer).toBe('open');
    await manager.miniPlayers.toggle();
    expect(video.closeMiniPlayer).toHaveBeenCalledOnce();
    expect(manager.snapshot()[0]?.miniPlayer).toBe('available');
  });

  it('CA-03: sair da aba com vídeo tocando abre sozinho; voltar devolve o vídeo à página', async () => {
    const { manager, video, videoId, otherId, settle } = await videoTab();
    manager.activate(otherId);
    await settle();
    expect(video.openMiniPlayer).toHaveBeenCalledOnce();
    expect(manager.snapshot()[0]?.miniPlayer).toBe('open');
    manager.activate(videoId);
    await settle();
    expect(video.closeMiniPlayer).toHaveBeenCalledOnce();
  });

  it('CA-03: o que o usuário abriu fica aberto quando ele volta para a aba', async () => {
    const { manager, video, videoId, otherId, settle } = await videoTab();
    await manager.miniPlayers.toggle();
    manager.activate(otherId);
    manager.activate(videoId);
    await settle();
    expect(video.openMiniPlayer).toHaveBeenCalledOnce();
    expect(video.closeMiniPlayer).not.toHaveBeenCalled();
  });

  it('CA-04: com a opção desligada ou sem vídeo tocando, trocar de aba não abre nada', async () => {
    const off = await videoTab(false);
    off.manager.activate(off.otherId);
    await off.settle();
    expect(off.video.openMiniPlayer).not.toHaveBeenCalled();

    const paused = await videoTab();
    paused.video.events.onMiniPlayerChanged('none');
    paused.manager.activate(paused.otherId);
    await paused.settle();
    expect(paused.video.openMiniPlayer).not.toHaveBeenCalled();
  });

  it('CA-05: minimizar abre o vídeo da aba ativa antes de congelar, e ele não congela', async () => {
    const { manager, video } = await videoTab();
    await manager.miniPlayers.windowAway(true);
    await manager.freezing.setWindowHidden(true);
    expect(video.openMiniPlayer).toHaveBeenCalledOnce();
    expect(video.setFrozen).not.toHaveBeenCalled();

    await manager.miniPlayers.windowAway(false);
    expect(video.closeMiniPlayer).toHaveBeenCalledOnce();
  });

  it('CA-07: ir para um jogo (outro programa) abre o vídeo; voltar para o Glove devolve', async () => {
    const { manager, video } = await videoTab();
    await manager.miniPlayers.windowAway(true);
    expect(video.openMiniPlayer).toHaveBeenCalledOnce();
    expect(manager.snapshot()[0]?.miniPlayer).toBe('open');
    await manager.miniPlayers.windowAway(false);
    expect(video.closeMiniPlayer).toHaveBeenCalledOnce();
  });

  it('CA-05: a aba de fundo com o vídeo flutuando não congela nem é suspensa', async () => {
    const { manager, video, otherId, settle, advance } = await videoTab();
    manager.activate(otherId);
    await settle();
    advance(60 * 60_000);
    await manager.freezing.suspendInactive(1_000);
    await manager.suspendInactive(1_000);
    expect(video.setFrozen).not.toHaveBeenCalledWith(true);
    expect(manager.snapshot()[0]?.isSuspended).toBe(false);
  });

  it('CA-06: a página nova fecha o modo mini que ficou para trás', async () => {
    const { manager, video } = await videoTab();
    await manager.miniPlayers.toggle();
    video.events.onDocumentNavigationStarted({ isSameDocument: false });
    expect(manager.snapshot()[0]?.miniPlayer).toBe('none');
  });

  it('a página sem vídeo não muda nada quando o atalho é usado', async () => {
    const { manager, video } = await videoTab();
    video.hasVideo = false;
    video.events.onMiniPlayerChanged('none');
    await manager.miniPlayers.toggle();
    expect(manager.snapshot()[0]?.miniPlayer).toBe('none');
  });
});
