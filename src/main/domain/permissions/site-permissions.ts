import { PERMISSION_KINDS, type PermissionKind } from '../../../contracts/permissions';
import { isSite } from '../blocker/site';

export type SavedDecision = 'allow' | 'block';

/** Decisões lembradas por site ("Sempre neste site" e "Bloquear"). */
export type SitePermissions = Readonly<
  Record<string, Readonly<Partial<Record<PermissionKind, SavedDecision>>>>
>;

/** Limite de sites com decisão guardada; evita que um arquivo adulterado cresça sem fim. */
export const MAX_SITES_WITH_PERMISSIONS = 5000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Lê decisões salvas, descartando sites, permissões e valores que não reconhece. */
export function normalizeSitePermissions(raw: unknown): SitePermissions {
  if (!isRecord(raw)) return {};
  const result: Record<string, Partial<Record<PermissionKind, SavedDecision>>> = {};
  for (const site of Object.keys(raw).sort().slice(0, MAX_SITES_WITH_PERMISSIONS)) {
    const decisions = raw[site];
    if (!isSite(site) || !isRecord(decisions)) continue;
    const kept: Partial<Record<PermissionKind, SavedDecision>> = {};
    for (const kind of PERMISSION_KINDS) {
      const decision = decisions[kind];
      if (decision === 'allow' || decision === 'block') kept[kind] = decision;
    }
    if (Object.keys(kept).length > 0) result[site] = kept;
  }
  return result;
}

export function rememberDecision(
  saved: SitePermissions,
  site: string,
  kinds: readonly PermissionKind[],
  decision: SavedDecision,
): SitePermissions {
  const decisions = { ...saved[site] };
  for (const kind of kinds) decisions[kind] = decision;
  return normalizeSitePermissions({ ...saved, [site]: decisions });
}

/** Esquece a decisão lembrada de uma permissão num site (RF-PRM-03). */
export function forgetDecision(
  saved: SitePermissions,
  site: string,
  kind: PermissionKind,
): SitePermissions {
  const decisions = Object.fromEntries(
    Object.entries(saved[site] ?? {}).filter(([candidate]) => candidate !== kind),
  );
  return normalizeSitePermissions({ ...saved, [site]: decisions });
}

/** As decisões lembradas como lista, em ordem de site e de permissão. */
export function listDecisions(
  saved: SitePermissions,
): { site: string; kind: PermissionKind; decision: SavedDecision }[] {
  return Object.keys(saved)
    .sort()
    .flatMap((site) =>
      PERMISSION_KINDS.flatMap((kind) => {
        const decision = saved[site]?.[kind];
        return decision ? [{ site, kind, decision }] : [];
      }),
    );
}

export type PermissionVerdict = 'granted' | 'blocked' | 'ask';

export type PermissionQuestion = {
  site: string;
  kinds: readonly PermissionKind[];
  saved: SitePermissions;
  /** Permissões concedidas "desta vez" a esta aba, neste site. */
  grantedOnce: ReadonlySet<PermissionKind>;
  /** Na janela privada, "sempre" salvo na janela normal não vale; "bloquear" vale. */
  isPrivate: boolean;
};

/**
 * O que fazer com um pedido de permissão (RF-PRM-01/02). Um pedido pode trazer mais de uma
 * permissão (câmera e microfone juntos): basta uma bloqueada para negar tudo, e só é
 * concedido sem perguntar quando todas já foram permitidas.
 */
export function decidePermission(question: PermissionQuestion): PermissionVerdict {
  const decisions = question.saved[question.site] ?? {};
  if (question.kinds.some((kind) => decisions[kind] === 'block')) return 'blocked';
  const allowed = (kind: PermissionKind) =>
    question.grantedOnce.has(kind) || (!question.isPrivate && decisions[kind] === 'allow');
  return question.kinds.length > 0 && question.kinds.every(allowed) ? 'granted' : 'ask';
}
