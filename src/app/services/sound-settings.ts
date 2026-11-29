import { Service, computed, signal } from '@angular/core';
import { readFlag, writeFlag } from './storage';

/** Remembers on this device that the player turned the sound off. */
const SOUND_OFF_KEY = 'reflect2026.soundOff';

/** Whether the game makes sound. On unless the player has turned it off. */
@Service()
export class SoundSettings {
  private readonly off = signal(readFlag(SOUND_OFF_KEY));
  readonly on = computed(() => !this.off());

  toggle(): void {
    const off = !this.off();
    this.off.set(off);
    writeFlag(SOUND_OFF_KEY, off);
  }
}
