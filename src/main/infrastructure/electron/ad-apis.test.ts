import { describe, expect, it, vi } from 'vitest';
import { AD_API_FEATURES, disableAdApis } from './ad-apis';

describe('disableAdApis', () => {
  it('desliga Topics, Protected Audience e quadros cercados numa opção só', () => {
    const appendSwitch = vi.fn();
    disableAdApis({ appendSwitch });
    expect(appendSwitch).toHaveBeenCalledOnce();
    expect(appendSwitch).toHaveBeenCalledWith(
      'disable-features',
      'BrowsingTopics,InterestGroupStorage,AdInterestGroupAPI,Fledge,FencedFrames',
    );
  });

  it('deixa o FedCM, que logins usam', () => {
    expect(AD_API_FEATURES.join(',')).not.toMatch(/FedCm/i);
  });
});
