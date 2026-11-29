/**
 * A tiny physical "tick" on phones that allow it (Android browsers do; iPhones don't).
 * Silently does nothing anywhere it isn't supported.
 */
export function tick(ms = 8): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Not supported or blocked: the visual press feedback still works.
  }
}
