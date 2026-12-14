import { describe, expect, it, vi } from 'vitest';
import type { SitePermissions } from '../domain/permissions/site-permissions';
import { PermissionService, type PermissionRequest } from './permission-service';

const TAB = 7;
const camera: PermissionRequest = {
  contentsId: TAB,
  url: 'https://meet.example.com/sala',
  kinds: ['camera'],
  scope: 'normal',
};

function setup(saved: SitePermissions = {}, save = vi.fn(() => Promise.resolve())) {
  const onChange = vi.fn();
  const service = new PermissionService({ save, onChange });
  service.start(saved);
  /** Faz o pedido e devolve o diálogo que ele abriu. */
  const ask = (request: PermissionRequest = camera) => {
    const result = service.request(request);
    const prompt = service.promptFor(request.contentsId);
    if (!prompt) throw new Error('O pedido não abriu um diálogo.');
    return { result, prompt };
  };
  return { service, ask, save, onChange };
}

describe('PermissionService', () => {
  it('pergunta antes de conceder e mostra o site, não o subdomínio (RF-PRM-01)', async () => {
    const { service, ask, onChange } = setup();
    const { result, prompt } = ask();
    expect(prompt).toMatchObject({ site: 'example.com', kinds: ['camera'], canRemember: true });
    expect(onChange).toHaveBeenCalledOnce();
    expect(service.isGranted(camera)).toBe(false);
    await service.answer(prompt.id, 'allow-once');
    await expect(result).resolves.toBe(true);
    expect(service.promptFor(TAB)).toBeNull();
  });

  it('"desta vez" vale para a aba até ela trocar de página, sem gravar', async () => {
    const { service, ask, save } = setup();
    const { prompt } = ask();
    await service.answer(prompt.id, 'allow-once');
    expect(service.isGranted(camera)).toBe(true);
    expect(service.isGranted({ ...camera, contentsId: 99 })).toBe(false);
    expect(save).not.toHaveBeenCalled();
    service.resetTab(TAB);
    expect(service.isGranted(camera)).toBe(false);
  });

  it('"sempre neste site" grava e vale para outras abas e subdomínios', async () => {
    const { service, ask, save } = setup();
    const { result, prompt } = ask();
    await service.answer(prompt.id, 'allow-always');
    await expect(result).resolves.toBe(true);
    expect(save).toHaveBeenCalledWith({ 'example.com': { camera: 'allow' } });
    await expect(
      service.request({ ...camera, contentsId: 99, url: 'https://app.example.com/' }),
    ).resolves.toBe(true);
  });

  it('"bloquear" grava e nega os próximos pedidos sem perguntar', async () => {
    const { service, ask, save } = setup();
    const { result, prompt } = ask();
    await service.answer(prompt.id, 'block');
    await expect(result).resolves.toBe(false);
    expect(save).toHaveBeenCalledWith({ 'example.com': { camera: 'block' } });
    await expect(service.request(camera)).resolves.toBe(false);
    expect(service.promptFor(TAB)).toBeNull();
  });

  it('fechar o diálogo nega só desta vez', async () => {
    const { service, ask, save } = setup();
    const { result, prompt } = ask();
    await service.answer(prompt.id, 'dismiss');
    await expect(result).resolves.toBe(false);
    expect(save).not.toHaveBeenCalled();
    void service.request(camera);
    expect(service.promptFor(TAB)).not.toBeNull();
  });

  it('nega os pedidos pendentes quando a aba troca de página ou fecha', async () => {
    const { service, ask } = setup();
    const { result } = ask();
    service.resetTab(TAB);
    await expect(result).resolves.toBe(false);
    expect(service.promptFor(TAB)).toBeNull();
  });

  it('mostra um pedido por vez em cada aba, na ordem de chegada', async () => {
    const { service, ask } = setup();
    const first = ask();
    void service.request({ ...camera, kinds: ['geolocation'] });
    expect(service.promptFor(TAB)).toMatchObject({ kinds: ['camera'] });
    await service.answer(first.prompt.id, 'dismiss');
    expect(service.promptFor(TAB)).toMatchObject({ kinds: ['geolocation'] });
  });

  it('nega sem perguntar o que não tem site (ex.: about:blank) ou não pede nada', async () => {
    const { service } = setup();
    await expect(service.request({ ...camera, url: 'about:blank' })).resolves.toBe(false);
    await expect(service.request({ ...camera, kinds: [] })).resolves.toBe(false);
    expect(service.promptFor(TAB)).toBeNull();
  });

  it('ignora resposta a um diálogo que já não existe', async () => {
    const { service, save } = setup();
    await service.answer(123, 'allow-always');
    expect(save).not.toHaveBeenCalled();
  });

  describe('câmera e microfone em uso (RF-PRM-04)', () => {
    const microphone: PermissionRequest = { ...camera, kinds: ['microphone'] };

    it('marca a aba quando a página recebe câmera ou microfone, não quando só pede', async () => {
      const { service, ask, onChange } = setup();
      const { result, prompt } = ask({ ...camera, kinds: ['microphone', 'camera'] });
      expect(service.mediaCaptureOf(TAB)).toEqual([]);
      onChange.mockClear();
      await service.answer(prompt.id, 'allow-once');
      await result;
      expect(service.mediaCaptureOf(TAB)).toEqual(['camera', 'microphone']);
      expect(onChange).toHaveBeenCalled();
      expect(service.mediaCaptureOf(99)).toEqual([]);
    });

    it('marca também o que já estava liberado, sem diálogo', async () => {
      const { service } = setup({ 'example.com': { microphone: 'allow' } });
      await expect(service.request(microphone)).resolves.toBe(true);
      expect(service.mediaCaptureOf(TAB)).toEqual(['microphone']);
    });

    it('não marca o que foi negado nem outras permissões', async () => {
      const { service, ask } = setup({ 'example.com': { camera: 'block' } });
      await service.request(camera);
      const { result, prompt } = ask({ ...camera, kinds: ['geolocation'] });
      await service.answer(prompt.id, 'allow-once');
      await result;
      expect(service.mediaCaptureOf(TAB)).toEqual([]);
    });

    it('desmarca quando a aba troca de página ou fecha', async () => {
      const { service, onChange } = setup({ 'example.com': { camera: 'allow' } });
      await service.request(camera);
      onChange.mockClear();
      service.resetTab(TAB);
      expect(service.mediaCaptureOf(TAB)).toEqual([]);
      expect(onChange).toHaveBeenCalledOnce();
    });

    it('não avisa a UI de novo quando a página pede o mesmo dispositivo outra vez', async () => {
      const { service, onChange } = setup({ 'example.com': { camera: 'allow' } });
      await service.request(camera);
      onChange.mockClear();
      await service.request(camera);
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe('janela privada (RF-PRM-02)', () => {
    const privateCamera: PermissionRequest = { ...camera, scope: 'private' };

    it('não oferece lembrar e nunca grava', async () => {
      const { service, ask, save } = setup();
      const { result, prompt } = ask(privateCamera);
      expect(prompt.canRemember).toBe(false);
      await service.answer(prompt.id, 'allow-always');
      await expect(result).resolves.toBe(true);
      expect(save).not.toHaveBeenCalled();
      expect(service.isGranted({ ...privateCamera, contentsId: 99 })).toBe(false);
    });

    it('"bloquear" vale para a aba até ela trocar de página', async () => {
      const { service, ask, save } = setup();
      const { prompt } = ask(privateCamera);
      await service.answer(prompt.id, 'block');
      await expect(service.request(privateCamera)).resolves.toBe(false);
      expect(save).not.toHaveBeenCalled();
      service.resetTab(TAB);
      void service.request(privateCamera);
      expect(service.promptFor(TAB)).not.toBeNull();
    });

    it('pergunta mesmo com "sempre" salvo na janela normal', () => {
      const { service } = setup({ 'example.com': { camera: 'allow' } });
      expect(service.isGranted(privateCamera)).toBe(false);
      expect(service.isGranted(camera)).toBe(true);
    });
  });

  it('diz se a aba tem câmera ou microfone liberados (FEAT-007)', async () => {
    const { service, ask } = setup({ 'example.com': { microphone: 'allow' } });
    expect(service.usesCameraOrMicrophone(TAB, camera.url, 'normal')).toBe(true);
    expect(service.usesCameraOrMicrophone(TAB, 'https://other.test/', 'normal')).toBe(false);
    expect(service.usesCameraOrMicrophone(TAB, camera.url, 'private')).toBe(false);

    const { prompt } = ask({ ...camera, url: 'https://other.test/', scope: 'private' });
    await service.answer(prompt.id, 'allow-once');
    expect(service.usesCameraOrMicrophone(TAB, 'https://other.test/', 'private')).toBe(true);
  });

  it('esquece as decisões de um site ou de todos (FEAT-023)', async () => {
    const { service, save, onChange } = setup({
      'a.com': { camera: 'allow' },
      'b.com': { microphone: 'block' },
    });
    await service.forgetSite('c.com');
    expect(save).not.toHaveBeenCalled();

    await service.forgetSite('a.com');
    expect(save).toHaveBeenLastCalledWith({ 'b.com': { microphone: 'block' } });
    expect(onChange).toHaveBeenCalledOnce();

    await service.forgetSite(null);
    expect(service.savedDecisions).toEqual({});
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('avisa o diário quando a página recebe a permissão e quando a aba troca (FEAT-062)', async () => {
    const onUseStarted = vi.fn();
    const onUsesEnded = vi.fn();
    const service = new PermissionService({
      save: () => Promise.resolve(),
      onChange: vi.fn(),
      onUseStarted,
      onUsesEnded,
    });
    service.start({ 'example.com': { camera: 'allow', microphone: 'block' } });
    await expect(service.request(camera)).resolves.toBe(true);
    expect(onUseStarted).toHaveBeenCalledWith({
      contentsId: TAB,
      site: 'example.com',
      kinds: ['camera'],
    });
    await expect(service.request({ ...camera, kinds: ['microphone'] })).resolves.toBe(false);
    expect(onUseStarted).toHaveBeenCalledOnce();
    service.resetTab(TAB);
    expect(onUsesEnded).toHaveBeenCalledWith(TAB);
  });

  it('FEAT-160: compartilhar a tela acende o ícone, vai ao diário e conta como chamada', () => {
    const onUseStarted = vi.fn();
    const service = new PermissionService({ save: vi.fn(), onChange: vi.fn(), onUseStarted });
    service.startScreenCapture(TAB, 'discord.com');
    expect(service.mediaCaptureOf(TAB)).toEqual(['screen']);
    expect(onUseStarted).toHaveBeenCalledWith({
      contentsId: TAB,
      site: 'discord.com',
      kinds: ['screen'],
    });
    expect(service.usesCameraOrMicrophone(TAB, 'https://discord.com/', 'normal')).toBe(true);
    service.resetTab(TAB);
    expect(service.mediaCaptureOf(TAB)).toEqual([]);
    expect(service.usesCameraOrMicrophone(TAB, 'https://discord.com/', 'normal')).toBe(false);
  });
});
