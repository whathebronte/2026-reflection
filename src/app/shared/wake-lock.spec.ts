import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScreenWake } from './wake-lock';

describe('ScreenWake', () => {
  let requests: number;
  let releases: number;

  beforeEach(() => {
    requests = 0;
    releases = 0;
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: vi.fn(async () => {
          requests++;
          const sentinel = {
            released: false,
            release: async () => {
              releases++;
              sentinel.released = true;
            },
          };
          return sentinel;
        }),
      },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('asks the phone to keep the screen on when it starts', async () => {
    const wake = new ScreenWake();
    wake.start();
    await Promise.resolve();
    expect(requests).toBe(1);
    wake.stop();
  });

  it('asks again when the app comes back after being hidden', async () => {
    const wake = new ScreenWake();
    wake.start();
    await Promise.resolve();
    // The browser releases the lock when the page is hidden.
    (
      await (navigator.wakeLock.request as ReturnType<typeof vi.fn>).mock.results[0].value
    ).released = true;
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(requests).toBe(2);
    wake.stop();
  });

  it('lets go of the lock when it stops', async () => {
    const wake = new ScreenWake();
    wake.start();
    await Promise.resolve();
    wake.stop();
    await Promise.resolve();
    expect(releases).toBe(1);
  });

  it('does nothing, and does not crash, where wake locks are unsupported', () => {
    Reflect.deleteProperty(navigator, 'wakeLock');
    const wake = new ScreenWake();
    expect(() => {
      wake.start();
      wake.stop();
    }).not.toThrow();
  });
});
