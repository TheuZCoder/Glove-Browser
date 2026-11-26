import type { PermissionDiary as Diary, PermissionUse } from '../../contracts/permission-diary';
import type { PermissionKind } from '../../contracts/permissions';
import {
  mergeDiary,
  PERMISSION_DIARY_LIMIT,
  PERMISSION_DIARY_WINDOW_MS,
} from '../domain/permissions/permission-diary';
import type { PermissionDiaryRepository } from './ports';

export type PermissionDiaryDependencies = {
  /** Aberto na partida; `null` antes, depois de fechar ou se o arquivo não abriu. */
  repository: () => PermissionDiaryRepository | null;
  now: () => number;
};

type OpenUse = { site: string; startedAt: number };

/**
 * Diário de permissões (FEAT-062, RF-PRM-05). Um uso começa quando a página recebe a
 * permissão e acaba quando a aba troca de página ou fecha, o mesmo limite do ícone de câmera
 * (FEAT-013). Só o fim vai para o disco: uma linha por uso, nada a cada pedido.
 */
export class PermissionDiary {
  private readonly open = new Map<number, Map<PermissionKind, OpenUse>>();

  constructor(private readonly deps: PermissionDiaryDependencies) {}

  /** A página da aba recebeu estas permissões. Pedir de novo não abre outro uso. */
  started(contentsId: number, site: string, kinds: readonly PermissionKind[]): void {
    if (!this.deps.repository()) return;
    const uses = this.open.get(contentsId) ?? new Map<PermissionKind, OpenUse>();
    const startedAt = this.deps.now();
    for (const kind of kinds) if (!uses.has(kind)) uses.set(kind, { site, startedAt });
    this.open.set(contentsId, uses);
  }

  /** A aba trocou de página ou fechou: os usos dela terminam agora. */
  ended(contentsId: number): void {
    const uses = this.open.get(contentsId);
    if (!uses) return;
    this.open.delete(contentsId);
    const endedAt = this.deps.now();
    this.deps
      .repository()
      ?.record(
        [...uses].map(([kind, { site, startedAt }]) => ({ site, kind, startedAt, endedAt })),
      );
  }

  /** Ao sair: tudo o que estava aberto termina agora, antes de o arquivo fechar. */
  endAll(): void {
    for (const contentsId of [...this.open.keys()]) this.ended(contentsId);
  }

  read(): Diary {
    const since = this.deps.now() - PERMISSION_DIARY_WINDOW_MS;
    const ended = this.deps.repository()?.list(since, PERMISSION_DIARY_LIMIT) ?? [];
    return { since, uses: mergeDiary(this.openUses(), ended) };
  }

  /** Limpar o histórico também limpa isto: os sites são sites que o usuário abriu. */
  removeMatching(filter: { since: number | null; site: string | null }): void {
    // Um uso em andamento está dentro de qualquer período: sai se o site bate.
    for (const uses of this.open.values()) {
      for (const [kind, { site }] of uses) {
        if (filter.site === null || filter.site === site) uses.delete(kind);
      }
    }
    this.deps.repository()?.removeMatching(filter);
  }

  private openUses(): PermissionUse[] {
    return [...this.open.values()].flatMap((uses) =>
      [...uses].map(([kind, { site, startedAt }]) => ({ site, kind, startedAt, endedAt: null })),
    );
  }
}
