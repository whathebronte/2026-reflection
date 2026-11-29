import { describe, expect, it } from 'vitest';
import { gestureFromDrag } from './swipe-card';

describe('gestureFromDrag', () => {
  it('reads left, right and up swipes', () => {
    expect(gestureFromDrag(-100, 5, 75)).toBe('next');
    expect(gestureFromDrag(100, 5, 75)).toBe('back');
    expect(gestureFromDrag(10, -120, 75)).toBe('skip');
  });

  it('ignores short drags and downward drags', () => {
    expect(gestureFromDrag(30, 10, 75)).toBeNull();
    expect(gestureFromDrag(0, 200, 75)).toBeNull();
  });

  it('prefers sideways when a drag is more sideways than up', () => {
    expect(gestureFromDrag(-150, -90, 75)).toBe('next');
  });
});
