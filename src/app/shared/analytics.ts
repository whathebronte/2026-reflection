/**
 * Anonymous event counts (GoatCounter), for questions like "how many people finish the game?".
 *
 * Privacy by design: only the fixed names below can ever be counted. There is no way to pass
 * free text, so nothing a person types (including what they burn) can end up here.
 */
export type EventName =
  | 'reflect-mode-solo'
  | 'reflect-mode-partner'
  | 'reflect-mode-group'
  | 'reflect-level-2'
  | 'reflect-level-3'
  | 'reflect-finished'
  | 'reflect-burned'
  | 'reflect-share'
  | 'reflect-play-again'
  | 'reflect-credit-click';

interface GoatCounter {
  count: (options: { event: true; path: string; title?: string }) => void;
}

const WAIT_MS = 500;
const GIVE_UP_AFTER_MS = 15000;

const pending: EventName[] = [];
const counted = new Set<EventName>();
let timer: ReturnType<typeof setInterval> | undefined;

function counter(): GoatCounter | undefined {
  const found = (window as unknown as { goatcounter?: Partial<GoatCounter> }).goatcounter;
  return typeof found?.count === 'function' ? (found as GoatCounter) : undefined;
}

/** Counts one event. If the counting script has not finished loading yet, it waits briefly. */
export function track(name: EventName): void {
  if (typeof window === 'undefined') return;
  const goat = counter();
  if (goat) {
    try {
      goat.count({ event: true, path: name });
    } catch {
      // Counting must never get in the way of the game.
    }
    return;
  }
  pending.push(name);
  if (timer) return;
  const startedAt = Date.now();
  timer = setInterval(() => {
    const ready = counter();
    if (ready || Date.now() - startedAt > GIVE_UP_AFTER_MS) {
      clearInterval(timer);
      timer = undefined;
      const waiting = pending.splice(0);
      if (ready) waiting.forEach((n) => track(n));
    }
  }, WAIT_MS);
}

/** Counts an event only the first time it happens in this visit. */
export function trackOnce(name: EventName): void {
  if (counted.has(name)) return;
  counted.add(name);
  track(name);
}

/** For tests: forget everything counted so far. */
export function resetAnalytics(): void {
  pending.length = 0;
  counted.clear();
  if (timer) clearInterval(timer);
  timer = undefined;
}
