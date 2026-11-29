import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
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
