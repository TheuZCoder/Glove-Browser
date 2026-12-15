/** Compartilhar a tela ou uma janela com o site (FEAT-160, RF-PRM-07). */

/** Pedido de `getDisplayMedia` da aba ativa esperando a escolha do usuário. */
export type ScreenSharePrompt = {
  id: number;
  site: string;
  /** O site pediu som e o sistema deixa mandar o som do computador junto (só no Windows). */
  canShareAudio: boolean;
};

export type ScreenShareSourceKind = 'screen' | 'window';

/** Uma tela ou janela que pode ser compartilhada, com uma miniatura pequena. */
export type ScreenShareSource = {
  /** Identificador do `desktopCapturer`, como `screen:0:0` ou `window:1234:0`. */
  id: string;
  name: string;
  kind: ScreenShareSourceKind;
  /** Miniatura em JPEG (`data:image/jpeg;base64,...`); vazia se o sistema não deu. */
  thumbnail: string;
};

/** `sourceId` `null`: o usuário cancelou. */
export type ScreenShareAnswerInput = { promptId: number; sourceId: string | null; audio: boolean };
