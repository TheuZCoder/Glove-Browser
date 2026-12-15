import { useCallback } from 'react';
import type { ExternalProtocolPrompt as ProtocolPromptState } from '../../contracts/external-protocols';
import type {
  PermissionAnswer,
  PermissionPrompt as PermissionPromptState,
} from '../../contracts/permissions';
import { ExternalProtocolPrompt } from '../features/external-protocol/ExternalProtocolPrompt';
import { PermissionPrompt } from '../features/permission-prompt/PermissionPrompt';
import { ScreenSharePrompt } from '../features/screen-share/ScreenSharePrompt';
import type { ScreenSharePrompt as ScreenSharePromptState } from '../../contracts/screen-share';
import type { useCommand } from '../shared/use-command';
import { useOverlayWhile, type OverlayReason } from '../shared/use-page-overlay';

type PagePromptsProps = {
  permissionPrompt: PermissionPromptState | null;
  screenSharePrompt: ScreenSharePromptState | null;
  protocolPrompt: ProtocolPromptState | null;
  run: ReturnType<typeof useCommand>;
  setOverlay: (reason: OverlayReason, open: boolean) => void;
};

/**
 * Os pedidos da página: permissão (FEAT-006), compartilhar a tela (FEAT-160) e abrir outro
 * aplicativo (FEAT-012). Todos precisam da área da página enquanto aparecem (BUG-001). Um de
 * cada vez, nesta ordem.
 */
export function PagePrompts({
  permissionPrompt,
  screenSharePrompt,
  protocolPrompt,
  run,
  setOverlay,
}: PagePromptsProps) {
  const { permissions, protocols, screenShare } = window.glove;
  const permissionId = permissionPrompt?.id ?? null;
  const screenShareId = screenSharePrompt?.id ?? null;
  const protocolId = protocolPrompt?.id ?? null;
  useOverlayWhile(setOverlay, 'permission', permissionId !== null);
  useOverlayWhile(setOverlay, 'protocol', protocolId !== null);
  useOverlayWhile(setOverlay, 'screenShare', screenShareId !== null);

  const answerPermission = useCallback(
    (answer: PermissionAnswer) => {
      if (permissionId !== null) run(permissions.answer(permissionId, answer));
    },
    [permissionId, permissions, run],
  );
  const answerScreenShare = useCallback(
    (sourceId: string | null, audio: boolean) => {
      if (screenShareId !== null) run(screenShare.answer(screenShareId, sourceId, audio));
    },
    [screenShareId, screenShare, run],
  );
  const answerProtocol = useCallback(
    (open: boolean) => {
      if (protocolId !== null) run(protocols.answer(protocolId, open));
    },
    [protocolId, protocols, run],
  );

  if (permissionPrompt) {
    return <PermissionPrompt prompt={permissionPrompt} onAnswer={answerPermission} />;
  }
  if (screenSharePrompt) {
    return (
      <ScreenSharePrompt
        key={screenSharePrompt.id}
        prompt={screenSharePrompt}
        onAnswer={answerScreenShare}
      />
    );
  }
  if (protocolPrompt) {
    return <ExternalProtocolPrompt prompt={protocolPrompt} onAnswer={answerProtocol} />;
  }
  return null;
}
