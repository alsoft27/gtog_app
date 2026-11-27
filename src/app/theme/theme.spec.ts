import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Theme } from './theme';

describe('Theme', () => {
  const getItem = vi.fn<() => string | null>();
  const setItem = vi.fn<(key: string, value: string) => void>();
  let root: HTMLElement;

  beforeEach(() => {
    getItem.mockReset().mockReturnValue(null);
    setItem.mockReset();
    root = document.createElement('html');
    TestBed.configureTestingModule({
      providers: [{
        provide: DOCUMENT,
        useValue: { documentElement: root, defaultView: { localStorage: { getItem, setItem } } },
      }],
    });
  });

  it.each([null, 'light', 'auto', 'invalid'])('starts in light with stored value %s', (stored) => {
    getItem.mockReturnValue(stored);
    expect(TestBed.inject(Theme).current()).toBe('light');
    expect(root.dataset['theme']).toBe('light');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('restores dark and writes only the explicit theme preference', () => {
    getItem.mockReturnValue('dark');
    const theme = TestBed.inject(Theme);
    expect(root.dataset['theme']).toBe('dark');

    theme.toggle();
    expect(theme.current()).toBe('light');
    expect(root.dataset['theme']).toBe('light');
    theme.toggle();
    expect(theme.current()).toBe('dark');
    expect(root.dataset['theme']).toBe('dark');
    expect(setItem.mock.calls).toEqual([['gtog-theme', 'light'], ['gtog-theme', 'dark']]);
  });

  it('allows toggling if the storage getter itself throws', () => {
    TestBed.overrideProvider(DOCUMENT, {
      useValue: {
        documentElement: root,
        defaultView: { get localStorage(): never { throw new DOMException('Blocked', 'SecurityError'); } },
      },
    });
    const theme = TestBed.inject(Theme);
    expect(theme.current()).toBe('light');
    expect(() => theme.toggle()).not.toThrow();
    expect(root.dataset['theme']).toBe('dark');
  });
});
