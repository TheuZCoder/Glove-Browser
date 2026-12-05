import { describe, expect, it } from 'vitest';
import {
  isResourceProfile,
  nextSuspensionAt,
  selectTabsToSuspend,
  SUSPEND_AFTER_MS,
  SUSPENSION_RETRY_MS,
  type SuspensionCandidate,
} from './tab-suspension';

const LIMIT = 30 * 60_000;
const NOW = 10 * LIMIT;
const idle = (overrides: Partial<SuspensionCandidate> = {}): SuspensionCandidate => ({
  id: 1,
  isActive: false,
  isPinned: false,
  hasPage: true,
  isLoading: false,
  inactiveSince: NOW - LIMIT,
  isAudible: false,
  usesCameraOrMicrophone: false,
  ...overrides,
});

describe('selectTabsToSuspend', () => {
  it('suspende a aba em segundo plano que passou do limite', () => {
    expect(selectTabsToSuspend([idle()], NOW, LIMIT)).toEqual([1]);
  });

  it('não suspende antes do limite', () => {
    expect(selectTabsToSuspend([idle({ inactiveSince: NOW - LIMIT + 1 })], NOW, LIMIT)).toEqual(
      [],
    );
  });

  it.each([
    ['ativa', { isActive: true }],
    ['sem página', { hasPage: false }],
    ['carregando', { isLoading: true }],
    ['tocando áudio', { isAudible: true }],
    ['com câmera ou microfone', { usesCameraOrMicrophone: true }],
  ])('nunca suspende a aba %s', (_name, overrides: Partial<SuspensionCandidate>) => {
    expect(selectTabsToSuspend([idle(overrides)], NOW, LIMIT)).toEqual([]);
  });

  it('não suspende nada no perfil sem limite', () => {
    expect(selectTabsToSuspend([idle({ inactiveSince: 0 })], NOW, null)).toEqual([]);
  });

  it('escolhe só as abas elegíveis entre várias', () => {
    const tabs = [idle({ id: 1 }), idle({ id: 2, isActive: true }), idle({ id: 3 })];
    expect(selectTabsToSuspend(tabs, NOW, LIMIT)).toEqual([1, 3]);
  });
});

describe('nextSuspensionAt (FEAT-041)', () => {
  it('é o prazo mais próximo entre as abas em segundo plano', () => {
    const tabs = [
      idle({ id: 1, inactiveSince: NOW - 10 }),
      idle({ id: 2, inactiveSince: NOW - 20 }),
    ];
    expect(nextSuspensionAt(tabs, NOW, LIMIT)).toBe(NOW - 20 + LIMIT);
  });

  it.each([
    ['perfil Desempenho', [idle()], null],
    ['sem abas', [], LIMIT],
    ['só a aba ativa', [idle({ isActive: true })], LIMIT],
    ['só abas sem página', [idle({ hasPage: false })], LIMIT],
  ] as const)('sem prazo: %s', (_, tabs, limit) => {
    expect(nextSuspensionAt(tabs, NOW, limit)).toBeNull();
  });

  it.each([
    ['tocando áudio', { isAudible: true }],
    ['em chamada', { usesCameraOrMicrophone: true }],
    ['carregando', { isLoading: true }],
  ])('aba vencida %s: confere de novo mais tarde', (_, held) => {
    expect(nextSuspensionAt([idle(held)], NOW, LIMIT)).toBe(NOW + SUSPENSION_RETRY_MS);
  });

  it('aba impedida mas longe do prazo: vale o prazo', () => {
    const tab = idle({ isAudible: true, inactiveSince: NOW });
    expect(nextSuspensionAt([tab], NOW, LIMIT)).toBe(NOW + LIMIT);
  });
});

describe('perfis de recursos', () => {
  it('seguem a D-21', () => {
    expect(SUSPEND_AFTER_MS).toEqual({
      economy: 5 * 60_000,
      balanced: 30 * 60_000,
      performance: null,
    });
  });

  it('reconhecem só os perfis conhecidos', () => {
    expect(isResourceProfile('balanced')).toBe(true);
    expect(isResourceProfile('turbo')).toBe(false);
    expect(isResourceProfile(1)).toBe(false);
  });
});
