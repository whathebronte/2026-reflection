import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GameFooter } from './game-footer';

describe('GameFooter at the end of the game', () => {
  function render() {
    const fixture = TestBed.createComponent(GameFooter);
    fixture.componentRef.setInput('view', { kind: 'end' });
    fixture.detectChanges();
    return fixture;
  }

  it('offers Play again and Share, with the maker credited underneath', () => {
    const el: HTMLElement = render().nativeElement;
    const buttons = [...el.querySelectorAll('button')].map((b) =>
      b.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(buttons).toEqual(['Play again', 'Share']);
    expect(el.querySelector('.credit a')?.textContent?.trim()).toBe('@whathebronte');
  });

  it('says Copied on the Share button for a moment after the link is copied', () => {
    const fixture = render();
    fixture.componentRef.setInput('copied', true);
    fixture.detectChanges();
    const labels = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].map((b) =>
      b.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(labels).toEqual(['Play again', 'Copied']);
  });

  it('tells the game when Share or Play again is pressed', () => {
    const fixture = render();
    const events: string[] = [];
    fixture.componentInstance.share.subscribe(() => events.push('share'));
    fixture.componentInstance.playAgain.subscribe(() => events.push('again'));
    const [again, share] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')];
    share.click();
    again.click();
    expect(events).toEqual(['share', 'again']);
  });
});
