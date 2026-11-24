/** Permissões sensíveis que o Glove pergunta antes de conceder (RF-PRM-01). */
export const PERMISSION_KINDS = [
  'camera',
  'microphone',
  'geolocation',
  'notifications',
  'clipboard-read',
  'midi',
] as const;

export type PermissionKind = (typeof PERMISSION_KINDS)[number];

/** Dispositivos que a barra mostra quando a página começou a usar (RF-PRM-04). */
export type MediaCaptureKind = Extract<PermissionKind, 'camera' | 'microphone'>;

/** Resposta do usuário ao diálogo. `dismiss` é fechar sem escolher: nega só desta vez. */
export const PERMISSION_ANSWERS = ['allow-once', 'allow-always', 'block', 'dismiss'] as const;

export type PermissionAnswer = (typeof PERMISSION_ANSWERS)[number];

/** Pedido de permissão esperando resposta na aba ativa. */
export type PermissionPrompt = {
  id: number;
  site: string;
  kinds: PermissionKind[];
  /** Falso na janela privada: lá nada é lembrado (RF-PRM-02). */
  canRemember: boolean;
};
