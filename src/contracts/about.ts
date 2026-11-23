/** "Sobre o Glove" e avisos de licença de terceiros (FEAT-028). */
export type AboutInfo = {
  version: string;
  /** Texto gerado no build; só é lido do disco quando a página de licenças abre. */
  notices: string;
};
