import { describe, expect, it } from 'vitest';
import type { PermissionKind } from '../../../contracts/permissions';
import {
  decidePermission,
  forgetDecision,
  listDecisions,
  normalizeSitePermissions,
  rememberDecision,
  type PermissionQuestion,
} from './site-permissions';

const ask = (partial: Partial<PermissionQuestion>) =>
  decidePermission({
    site: 'example.com',
    kinds: ['camera'],
    saved: {},
    grantedOnce: new Set<PermissionKind>(),
    isPrivate: false,
    ...partial,
  });

describe('decidePermission', () => {
  it('pergunta quando não há decisão', () => {
    expect(ask({})).toBe('ask');
  });

  it('concede sem perguntar o que foi permitido "sempre neste site"', () => {
    expect(ask({ saved: { 'example.com': { camera: 'allow' } } })).toBe('granted');
  });

  it('a decisão de um site não vale para outro', () => {
    expect(ask({ saved: { 'other.org': { camera: 'allow' } } })).toBe('ask');
  });

  it('nega o que foi bloqueado, mesmo junto de algo permitido', () => {
    const saved = { 'example.com': { camera: 'allow', microphone: 'block' } } as const;
    expect(ask({ saved, kinds: ['camera', 'microphone'] })).toBe('blocked');
  });

  it('pergunta quando só parte do pedido já foi permitida', () => {
    const saved = { 'example.com': { camera: 'allow' } } as const;
    expect(ask({ saved, kinds: ['camera', 'microphone'] })).toBe('ask');
  });

  it('concede o que foi permitido desta vez na aba', () => {
    expect(ask({ grantedOnce: new Set<PermissionKind>(['camera']) })).toBe('granted');
  });

  it('na janela privada, "sempre" salvo não vale, mas "bloquear" vale (RF-PRM-02)', () => {
    expect(ask({ isPrivate: true, saved: { 'example.com': { camera: 'allow' } } })).toBe('ask');
    expect(ask({ isPrivate: true, saved: { 'example.com': { camera: 'block' } } })).toBe('blocked');
  });

  it('nunca concede um pedido vazio', () => {
    expect(ask({ kinds: [] })).toBe('ask');
  });
});

describe('rememberDecision', () => {
  it('guarda a decisão de cada permissão do pedido, sem apagar as outras', () => {
    const saved = rememberDecision({ 'a.com': { midi: 'block' } }, 'a.com', ['camera'], 'allow');
    expect(saved).toEqual({ 'a.com': { midi: 'block', camera: 'allow' } });
  });
});

describe('normalizeSitePermissions', () => {
  it('descarta sites, permissões e valores desconhecidos', () => {
    expect(
      normalizeSitePermissions({
        'a.com': { camera: 'allow', usb: 'allow', midi: 'talvez' },
        'https://b.com': { camera: 'allow' },
        'c.com': 'allow',
        'd.com': {},
      }),
    ).toEqual({ 'a.com': { camera: 'allow' } });
  });

  it.each([null, [], 'texto', 42])('devolve vazio para %o', (raw) => {
    expect(normalizeSitePermissions(raw)).toEqual({});
  });
});

describe('forgetDecision e listDecisions (RF-PRM-03)', () => {
  const saved = {
    'b.test': { camera: 'allow' },
    'a.test': { microphone: 'block', camera: 'allow' },
  } as const;

  it('esquece só a permissão pedida e remove o site sem decisões', () => {
    expect(forgetDecision(saved, 'a.test', 'camera')).toEqual({
      'a.test': { microphone: 'block' },
      'b.test': { camera: 'allow' },
    });
    expect(forgetDecision(saved, 'b.test', 'camera')).toEqual({
      'a.test': { microphone: 'block', camera: 'allow' },
    });
  });

  it('lista em ordem de site e de permissão', () => {
    expect(listDecisions(saved)).toEqual([
      { site: 'a.test', kind: 'camera', decision: 'allow' },
      { site: 'a.test', kind: 'microphone', decision: 'block' },
      { site: 'b.test', kind: 'camera', decision: 'allow' },
    ]);
  });
});
