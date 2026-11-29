import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { tick } from './shared/haptics';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  styles: ':host { display: block; height: 100%; }',
  host: { '(document:pointerdown)': 'onPress($event)' },
})
export class App {
  /** Every button press gives a small tick on phones that support it. */
  protected onPress(e: PointerEvent): void {
    const button = (e.target as Element | null)?.closest('button');
    if (button && !(button as HTMLButtonElement).disabled) tick();
  }
}
