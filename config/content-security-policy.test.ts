import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy } from './content-security-policy';

function directive(policy: string, name: string): string | undefined {
  return policy.split('; ').find((entry) => entry.startsWith(`${name} `));
}

describe('buildContentSecurityPolicy', () => {
  it('não permite script inline em produção', () => {
    const policy = buildContentSecurityPolicy({ development: false });
    expect(directive(policy, 'script-src')).toBe("script-src 'self'");
    expect(policy).not.toContain('127.0.0.1');
  });

  it('libera apenas o servidor local de desenvolvimento no modo dev', () => {
    const policy = buildContentSecurityPolicy({ development: true });
    expect(directive(policy, 'script-src')).toContain("'unsafe-inline'");
    expect(directive(policy, 'connect-src')).toContain('ws://127.0.0.1:5173');
  });

  it('bloqueia plugins e mudança de base em qualquer modo', () => {
    for (const development of [true, false]) {
      const policy = buildContentSecurityPolicy({ development });
      expect(directive(policy, 'object-src')).toBe("object-src 'none'");
      expect(directive(policy, 'base-uri')).toBe("base-uri 'none'");
    }
  });
});
