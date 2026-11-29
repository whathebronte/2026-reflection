import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isNoteFontReady, loadNoteFont } from './note-font';

interface FakeFonts {
  check: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
}

function install(fonts: FakeFonts | undefined): void {
  Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
}

describe('note font', () => {
  beforeEach(() => install(undefined));
  afterEach(() => Reflect.deleteProperty(document, 'fonts'));

  it('counts as ready where the browser has no font loading to wait for', async () => {
    expect(isNoteFontReady()).toBe(true);
    await expect(loadNoteFont()).resolves.toBeUndefined();
  });

  it('asks for the handwriting and waits for it to arrive', async () => {
    let arrive: () => void = () => undefined;
    const fonts: FakeFonts = {
      check: vi.fn(() => false),
      load: vi.fn(() => new Promise<void>((resolve) => (arrive = resolve))),
    };
    install(fonts);
    let done = false;
    const waiting = loadNoteFont(5000).then(() => (done = true));
    await Promise.resolve();
    expect(fonts.load).toHaveBeenCalledOnce();
    expect(done).toBe(false);
    arrive();
    await waiting;
    expect(done).toBe(true);
  });

  it('does not start a second download while one is under way', async () => {
    const fonts: FakeFonts = {
      check: vi.fn(() => false),
      load: vi.fn(() => new Promise<void>(() => undefined)),
    };
    install(fonts);
    const first = loadNoteFont(30);
    const second = loadNoteFont(30);
    await Promise.all([first, second]);
    expect(fonts.load).toHaveBeenCalledOnce();
  });

  it('stops waiting after the time limit so the paper is never left blank', async () => {
    install({ check: vi.fn(() => false), load: vi.fn(() => new Promise<void>(() => undefined)) });
    const started = Date.now();
    await loadNoteFont(40);
    expect(Date.now() - started).toBeGreaterThanOrEqual(35);
  });

  it('carries on if the font fails to load', async () => {
    install({ check: vi.fn(() => false), load: vi.fn(() => Promise.reject(new Error('offline'))) });
    await expect(loadNoteFont(500)).resolves.toBeUndefined();
  });

  it('skips the download when the font is already loaded', async () => {
    const fonts: FakeFonts = { check: vi.fn(() => true), load: vi.fn() };
    install(fonts);
    await loadNoteFont();
    expect(fonts.load).not.toHaveBeenCalled();
  });
});
