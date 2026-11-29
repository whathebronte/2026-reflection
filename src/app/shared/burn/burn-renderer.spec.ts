import { describe, expect, it } from 'vitest';
import { burnProgress, makeNoise, wrapText } from './burn-renderer';

const byLength = (s: string) => s.length;

describe('wrapText', () => {
  it('breaks lines at word boundaries to fit the width', () => {
    expect(wrapText('one two three four', 9, byLength)).toEqual(['one two', 'three', 'four']);
  });

  it('keeps line breaks the writer typed', () => {
    expect(wrapText('first\nsecond', 50, byLength)).toEqual(['first', 'second']);
  });

  it('never drops a single long word', () => {
    expect(wrapText('extraordinarily', 5, byLength)).toEqual(['extraordinarily']);
  });
});

describe('makeNoise', () => {
  it('returns smooth values between 0 and 1', () => {
    const noise = makeNoise(() => 0.5);
    expect(noise(3.3, 7.7)).toBeCloseTo(0.5);
    const random = makeNoise();
    for (let i = 0; i < 50; i++) {
      const v = random(i * 0.37, i * 0.91);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe('burnProgress', () => {
  it('starts slowly and ends with the whole sheet burnt', () => {
    expect(burnProgress(0)).toBeLessThan(0);
    expect(burnProgress(0.2) - burnProgress(0)).toBeLessThan(burnProgress(1) - burnProgress(0.8));
    expect(burnProgress(1)).toBeGreaterThan(1.1);
  });
});
