import { useCallback } from 'react';
import type { ExternalProtocolPrompt as ProtocolPromptState } from '../../contracts/external-protocols';
import type {
  PermissionAnswer,
  PermissionPrompt as PermissionPromptState,
} from '../../contracts/permissions';
import { ExternalProtocolPrompt } from '../features/external-protocol/ExternalProtocolPrompt';
import { PermissionPrompt } from '../features/permission-prompt/PermissionPrompt';
import type { useCommand } from '../shared/use-command';
import { useOverlayWhile, type OverlayReason } from '../shared/use-page-overlay';

type PagePromptsProps = {
  permissionPrompt: PermissionPromptState | null;
  protocolPrompt: ProtocolPromptState | null;
  run: ReturnType<typeof useCommand>;
  setOverlay: (reason: OverlayReason, open: boolean) => void;
};

/**
 * Os pedidos da página: permissão (FEAT-006) e abrir outro aplicativo (FEAT-012). Os dois
 * precisam da área da página enquanto aparecem (BUG-001). Um de cada vez; a permissão vem antes.
 */
export function PagePrompts({
  permissionPrompt,
  protocolPrompt,
  run,
  setOverlay,
}: PagePromptsProps) {
  const { permissions, protocols } = window.glove;
  const permissionId = permissionPrompt?.id ?? null;
  const protocolId = protocolPrompt?.id ?? null;
  useOverlayWhile(setOverlay, 'permission', permissionId !== null);
  useOverlayWhile(setOverlay, 'protocol', protocolId !== null);

  const answerPermission = useCallback(
    (answer: PermissionAnswer) => {
      if (permissionId !== null) run(permissions.answer(permissionId, answer));
    },
    [permissionId, permissions, run],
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
  if (protocolPrompt) {
    return <ExternalProtocolPrompt prompt={protocolPrompt} onAnswer={answerProtocol} />;
  }
  return null;
}
