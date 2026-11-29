import { Directive, ElementRef, inject, input, output } from '@angular/core';
import { EnterMotion, ExitMotion, Gesture } from '../models/game';

/** How far (in pixels) a drag must travel to count as a swipe. */
export const SWIPE_DISTANCE = 75;
/** How far a drag travels before the "Next card / Back / Next level" hint appears. */
export const HINT_DISTANCE = 40;

/** Turns a drag into a gesture: up beats sideways when the drag is mostly vertical. */
export function gestureFromDrag(dx: number, dy: number, threshold: number): Gesture | null {
  if (dy < -threshold && Math.abs(dy) > Math.abs(dx)) return 'skip';
  if (dx < -threshold) return 'next';
  if (dx > threshold) return 'back';
  return null;
}

const EXIT_TRANSFORM: Record<Exclude<ExitMotion, 'flip'>, string> = {
  left: 'translate(-135%, -4%) rotate(-14deg)',
  right: 'translate(135%, -4%) rotate(14deg)',
  up: 'translate(0, -145%)',
};

interface Drag {
  x: number;
  y: number;
  dx: number;
  dy: number;
  moved: boolean;
}

/**
 * Makes an element behave like a card in the hand: drag it around, let go to swipe or tap,
 * and play the fly-away, flip, spring-back and shake animations the game asks for.
 */
@Directive({
  selector: '[appSwipeCard]',
  host: {
    '(pointerdown)': 'onDown($event)',
    '(pointermove)': 'onMove($event)',
    '(pointerup)': 'onUp()',
    '(pointercancel)': 'onCancel()',
  },
})
export class SwipeCard {
  readonly gesture = output<Gesture>();
  readonly dragIntent = output<Gesture | null>();
  readonly locked = input(false);

  private readonly el: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  private drag: Drag | null = null;

  private get reducedMotion(): boolean {
    return (
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  protected onDown(e: PointerEvent): void {
    if (this.locked() || (e.target as Element | null)?.closest('button')) return;
    this.drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
    this.el.setPointerCapture?.(e.pointerId);
    // The card dips slightly under the finger, like pressing a real card.
    this.el.style.transition = 'transform 0.08s ease-out';
    this.el.style.transform = 'scale(0.985)';
  }

  protected onMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (Math.hypot(d.dx, d.dy) > 7) d.moved = true;
    if (!d.moved) return;
    this.el.style.transition = 'none';
    this.el.style.transform = `translate(${d.dx}px, ${Math.min(d.dy, 40)}px) rotate(${d.dx * 0.05}deg)`;
    this.dragIntent.emit(gestureFromDrag(d.dx, d.dy, HINT_DISTANCE));
  }

  protected onUp(): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.dragIntent.emit(null);
    if (!d.moved) {
      this.gesture.emit('tap');
      return;
    }
    const g = gestureFromDrag(d.dx, d.dy, SWIPE_DISTANCE);
    if (g) this.gesture.emit(g);
    else this.snap();
  }

  protected onCancel(): void {
    this.drag = null;
    this.dragIntent.emit(null);
    this.snap();
  }

  /** Sends the card off screen (or half-flips it). Resolves when it is out of sight. */
  out(motion: ExitMotion): Promise<void> {
    if (this.reducedMotion) return Promise.resolve();
    const s = this.el.style;
    if (motion === 'flip') {
      s.transition = 'transform .17s ease-in';
      s.transform = 'rotateY(90deg)';
      return wait(170);
    }
    s.transition = 'transform .26s ease-in, opacity .26s ease-in';
    s.transform = EXIT_TRANSFORM[motion];
    s.opacity = '0';
    return wait(240);
  }

  /** Brings the next card in. */
  enter(motion: EnterMotion): void {
    const s = this.el.style;
    s.transition = 'none';
    s.transform = '';
    s.opacity = '';
    this.el.classList.remove('enter-rise', 'enter-from-left', 'enter-flip', 'shake');
    if (this.reducedMotion) return;
    void this.el.offsetWidth;
    this.el.classList.add(`enter-${motion}`);
  }

  /** Springs back to the middle after a drag that was too short. */
  snap(): void {
    this.el.style.transition = 'transform .32s cubic-bezier(.2,1.5,.4,1)';
    this.el.style.transform = '';
  }

  /** A small "not that way" wobble. */
  shake(): void {
    this.snap();
    this.el.classList.remove('shake');
    void this.el.offsetWidth;
    this.el.classList.add('shake');
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
