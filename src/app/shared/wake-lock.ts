/**
 * Keeps the phone's screen from dimming and locking while someone is reading a card.
 * It only works while the page is open, and quietly does nothing on browsers without support.
 * The browser drops the lock whenever the app is hidden, so it is asked for again on return.
 */
export class ScreenWake {
  private sentinel: WakeLockSentinel | null = null;
  private wanted = false;
  private readonly onVisible = (): void => {
    if (this.wanted && document.visibilityState === 'visible') void this.request();
  };

  start(): void {
    this.wanted = true;
    document.addEventListener('visibilitychange', this.onVisible);
    void this.request();
  }

  stop(): void {
    this.wanted = false;
    document.removeEventListener('visibilitychange', this.onVisible);
    void this.sentinel?.release().catch(() => undefined);
    this.sentinel = null;
  }

  private async request(): Promise<void> {
    try {
      if (this.sentinel && !this.sentinel.released) return;
      this.sentinel = (await navigator.wakeLock?.request('screen')) ?? null;
    } catch {
      // Not supported, or the phone is in battery saver: nothing to do.
    }
  }
}
