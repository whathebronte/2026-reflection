import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAnalytics, track, trackOnce } from './analytics';

interface Counter {
  count: ReturnType<typeof vi.fn>;
}
const win = window as unknown as { goatcounter?: Counter | { count?: unknown } };

describe('analytics', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetAnalytics();
    delete win.goatcounter;
  });
  afterEach(() => {
    resetAnalytics();
    delete win.goatcounter;
    vi.useRealTimers();
  });

  it('counts an event by its name, with nothing else attached', () => {
    const count = vi.fn();
    win.goatcounter = { count };
    track('reflect-burned');
    expect(count).toHaveBeenCalledOnce();
    expect(count).toHaveBeenCalledWith({ event: true, path: 'reflect-burned' });
  });

  it('counts a once-only event just once per visit', () => {
    const count = vi.fn();
    win.goatcounter = { count };
    trackOnce('reflect-finished');
    trackOnce('reflect-finished');
    trackOnce('reflect-level-2');
    expect(count.mock.calls.map((c) => c[0].path)).toEqual(['reflect-finished', 'reflect-level-2']);
  });

  it('waits for the counting script to load, then sends what was waiting', () => {
    track('reflect-mode-group');
    vi.advanceTimersByTime(1200);
    const count = vi.fn();
    win.goatcounter = { count };
    vi.advanceTimersByTime(600);
    expect(count).toHaveBeenCalledWith({ event: true, path: 'reflect-mode-group' });
  });

  it('gives up quietly if the script never loads (for example, a content blocker)', () => {
    expect(() => {
      track('reflect-share');
      vi.advanceTimersByTime(20000);
    }).not.toThrow();
  });

  it('never lets a counting error reach the game', () => {
    win.goatcounter = {
      count: vi.fn(() => {
        throw new Error('boom');
      }),
    };
    expect(() => track('reflect-share')).not.toThrow();
  });
});
