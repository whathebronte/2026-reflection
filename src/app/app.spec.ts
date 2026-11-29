import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAnalytics } from './shared/analytics';
import { App } from './app';
import { Game } from './features/game/game';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('creates the app', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });
});

describe('Game screen', () => {
  beforeEach(() => localStorage.clear());

  it('opens on the title card and asks who is playing', async () => {
    const fixture = TestBed.createComponent(Game);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.card')?.textContent).toContain('Reflect');
    const buttons = [...el.querySelectorAll('app-game-footer button')].map((b) =>
      b.textContent?.trim(),
    );
    expect(buttons.join(' ')).toContain('Just me');
    expect(buttons.join(' ')).toContain('A group');
  });

  it('shows the how-to-play card after choosing who is playing', async () => {
    const fixture = TestBed.createComponent(Game);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    (el.querySelector('app-game-footer button') as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 300));
    await fixture.whenStable();
    expect(el.querySelector('.card')?.textContent).toContain('How to play');
  });
});

describe('Game events', () => {
  const win = window as unknown as { goatcounter?: { count: ReturnType<typeof vi.fn> } };
  let count: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    resetAnalytics();
    count = vi.fn();
    win.goatcounter = { count };
  });
  afterEach(() => {
    resetAnalytics();
    delete win.goatcounter;
  });

  it('counts who is playing when someone picks a mode, and nothing about what they say', async () => {
    const fixture = TestBed.createComponent(Game);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    const group = [...el.querySelectorAll('app-game-footer button')].find((b) =>
      b.textContent?.includes('A group'),
    );
    (group as HTMLButtonElement).click();
    expect(count).toHaveBeenCalledWith({ event: true, path: 'reflect-mode-group' });
    expect(count).toHaveBeenCalledTimes(1);
  });
});
