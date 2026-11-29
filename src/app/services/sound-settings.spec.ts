import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { SoundSettings } from './sound-settings';

describe('SoundSettings', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('has sound on by default', () => {
    expect(TestBed.inject(SoundSettings).on()).toBe(true);
  });

  it('remembers that sound was turned off, and back on', () => {
    TestBed.inject(SoundSettings).toggle();
    expect(localStorage.getItem('reflect2026.soundOff')).toBe('1');

    TestBed.resetTestingModule();
    const again = TestBed.inject(SoundSettings);
    expect(again.on()).toBe(false);
    again.toggle();
    expect(again.on()).toBe(true);
    expect(localStorage.getItem('reflect2026.soundOff')).toBeNull();
  });
});
