/**
 * Tiny wrapper around the browser's local storage. Storage can be missing or blocked
 * (private browsing, strict settings), so every call is wrapped and failures are ignored.
 * Only harmless conveniences are stored here, never anything personal.
 */
export function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(key: string, value: boolean): void {
  try {
    if (value) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    // Storage unavailable: the game still works, it just forgets.
  }
}
