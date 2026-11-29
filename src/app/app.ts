import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { track } from './shared/analytics';
import { tick } from './shared/haptics';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  styles: ':host { display: block; height: 100%; }',
  host: { '(document:pointerdown)': 'onPress($event)', '(document:click)': 'onClick($event)' },
})
export class App {
  /** Every button press gives a small tick on phones that support it. */
  protected onPress(e: PointerEvent): void {
    const button = (e.target as Element | null)?.closest('button');
    if (button && !(button as HTMLButtonElement).disabled) tick();
  }

  /** Counts taps on the maker's credit link, so you can see if it brings anyone to Instagram. */
  protected onClick(e: MouseEvent): void {
    if ((e.target as Element | null)?.closest('.credit a')) track('reflect-credit-click');
  }
}
