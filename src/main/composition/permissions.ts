import type { Session } from 'electron';
import { PermissionService } from '../application/permission-service';
import { savePreferences, type PreferencesStore } from '../application/save-preferences';
import { ScreenShareService } from '../application/screen-share-service';
import {
  installScreenCapture,
  listCaptureSources,
} from '../infrastructure/electron/screen-capture';
import type { IpcHandlers, IpcSender } from '../ipc/router';
import type { createInsights } from './insights';
import type { createPresenting } from './presenting';
import type { BrowserRuntime } from './runtime';
import { testScreenSources } from './test-switches';

export type PermissionSources = {
  store: PreferencesStore;
  /** O diário de permissões (FEAT-062). */
  insights: Pick<ReturnType<typeof createInsights>, 'permissionDiary'>;
  /** Modo tela compartilhada (FEAT-061). */
  presenting: ReturnType<typeof createPresenting>;
  publish: () => void;
  runtimeOf: (sender: IpcSender) => BrowserRuntime;
};

/**
 * Permissões sensíveis (FEAT-006) e compartilhar a tela (FEAT-160). A captura da tela começa
 * como a da câmera: ícone na aba, diário de permissões e a aba não congela; e o modo tela
 * compartilhada liga, para o histórico e as outras abas não aparecerem na transmissão.
 */
export function createPermissions({
  store,
  insights,
  presenting,
  publish,
  runtimeOf,
}: PermissionSources) {
  const permissions = new PermissionService({
    save: (sitePermissions) => savePreferences(store, { sitePermissions }),
    onChange: publish,
    onUseStarted: insights.permissionDiary.started,
    onUsesEnded: insights.permissionDiary.ended,
  });
  const service = new ScreenShareService({
    listSources: () => {
      const fake = testScreenSources();
      return fake ? Promise.resolve(fake) : listCaptureSources();
    },
    supportsSystemAudio: process.platform === 'win32',
    onChange: publish,
    onStarted: (contentsId, site) => {
      permissions.startScreenCapture(contentsId, site);
      presenting.turnOn();
    },
  });
  /** Uma janela só mexe no pedido que ela mesma está mostrando. */
  const isShownBy = (sender: IpcSender, promptId: number) =>
    service.promptFor(runtimeOf(sender).tabs.activeContentsId())?.id === promptId;
  const screenShare = {
    promptFor: (contentsId: number | null) => service.promptFor(contentsId),
    isPresenting: presenting.isOn,
    sessionPrepared: (target: Session, tor: boolean) => {
      installScreenCapture(target, tor, service);
    },
    handlers: (): Pick<
      IpcHandlers,
      'screen-share:sources' | 'screen-share:answer' | 'browser:toggle-presenting'
    > => ({
      ...presenting.handlers(),
      'screen-share:sources': (promptId, sender) =>
        isShownBy(sender, promptId) ? service.sources(promptId) : [],
      'screen-share:answer': ({ promptId, sourceId, audio }, sender) => {
        if (isShownBy(sender, promptId)) service.answer(promptId, sourceId, audio);
      },
    }),
  };
  return { permissions, screenShare };
}
