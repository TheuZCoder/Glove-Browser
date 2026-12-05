import { ipcMain, webContents } from 'electron';
import { EMBED_CHANNELS, type BlockedEmbed } from '../../../contracts/embeds';
import type { EmbedGuard } from '../../application/embed-guard';

/** O endereço da página do conteúdo, se ele ainda existe. */
export function pageUrlOf(contentsId: number): string | null {
  const contents = webContents.fromId(contentsId);
  return contents && !contents.isDestroyed() ? contents.getURL() : null;
}

/** Conta ao script da aba (documento principal) que o quadro parou. */
export function notifyBlockedEmbed(contentsId: number, embed: BlockedEmbed): void {
  const contents = webContents.fromId(contentsId);
  if (contents && !contents.isDestroyed()) contents.send(EMBED_CHANNELS.blocked, embed);
}

const followed = new Set<number>();

/**
 * Ouve o clique em "Carregar" do script das abas (FEAT-121). Só o documento principal libera, e
 * só endereços da lista: um script da página não chega a este canal (mundo isolado).
 */
export function listenEmbeds(guard: Pick<EmbedGuard, 'allow' | 'forget'>): void {
  ipcMain.handle(EMBED_CHANNELS.load, (event, url: unknown) => {
    const { sender, senderFrame } = event;
    if (typeof url !== 'string' || senderFrame === null || senderFrame !== sender.mainFrame) {
      return false;
    }
    const allowed = guard.allow(sender.id, url);
    if (allowed && !followed.has(sender.id)) {
      const { id } = sender;
      followed.add(id);
      sender.once('destroyed', () => {
        followed.delete(id);
        guard.forget(id);
      });
    }
    return allowed;
  });
}
