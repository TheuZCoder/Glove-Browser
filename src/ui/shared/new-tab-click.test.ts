import type { KeyboardEvent, MouseEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { linkClickHandlers, wantsNewTab } from './new-tab-click';

/** Um clique de mentira com só o que os tratadores leem. */
function click(init: Partial<Pick<MouseEvent, 'button' | 'ctrlKey' | 'metaKey'>> = {}) {
  const event = { button: 0, ctrlKey: false, metaKey: false, preventDefault: vi.fn(), ...init };
  return event as typeof event & MouseEvent;
}

function handlers() {
  const open = vi.fn();
  const openInNewTab = vi.fn();
  return { open, openInNewTab, ...linkClickHandlers(open, openInNewTab) };
}

describe('wantsNewTab (FEAT-153)', () => {
  it('CA-01: clique do meio, Ctrl+clique e Cmd+clique pedem nova aba', () => {
    expect(wantsNewTab(click({ button: 1 }))).toBe(true);
    expect(wantsNewTab(click({ ctrlKey: true }))).toBe(true);
    expect(wantsNewTab(click({ metaKey: true }))).toBe(true);
  });

  it('CA-02: o clique normal e o botão direito não pedem', () => {
    expect(wantsNewTab(click())).toBe(false);
    expect(wantsNewTab(click({ button: 2 }))).toBe(false);
  });
});

describe('linkClickHandlers (FEAT-153)', () => {
  it('CA-02: o clique normal abre na aba atual, como antes', () => {
    const { onClick, open, openInNewTab } = handlers();
    onClick(click());
    expect(open).toHaveBeenCalledOnce();
    expect(openInNewTab).not.toHaveBeenCalled();
  });

  it('CA-04: Ctrl+Enter no botão focado abre em nova aba; Enter sozinho fica com o clique', () => {
    const { onKeyDown, open, openInNewTab } = handlers();
    const plain = { key: 'Enter', ctrlKey: false, metaKey: false, preventDefault: vi.fn() };
    onKeyDown(plain as unknown as KeyboardEvent);
    expect(plain.preventDefault).not.toHaveBeenCalled();
    const withCtrl = { ...plain, ctrlKey: true, preventDefault: vi.fn() };
    onKeyDown(withCtrl as unknown as KeyboardEvent);
    expect(withCtrl.preventDefault).toHaveBeenCalled();
    expect(openInNewTab).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
  });

  it('CA-01: Ctrl+clique abre em nova aba', () => {
    const { onClick, open, openInNewTab } = handlers();
    onClick(click({ ctrlKey: true }));
    expect(openInNewTab).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
  });

  it('CA-01: o clique do meio abre em nova aba, sem a rolagem automática do Chromium', () => {
    const { onAuxClick, onMouseDown, open, openInNewTab } = handlers();
    const down = click({ button: 1 });
    onMouseDown(down);
    expect(down.preventDefault).toHaveBeenCalled();
    onAuxClick(click({ button: 1 }));
    expect(openInNewTab).toHaveBeenCalledOnce();
    expect(open).not.toHaveBeenCalled();
  });

  it('o botão direito fica para o menu do link (FEAT-141)', () => {
    const { onAuxClick, onMouseDown, open, openInNewTab } = handlers();
    const down = click({ button: 2 });
    onMouseDown(down);
    onAuxClick(click({ button: 2 }));
    expect(down.preventDefault).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(openInNewTab).not.toHaveBeenCalled();
  });
});
