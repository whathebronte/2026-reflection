import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { BurnRitual } from '../burn-ritual/burn-ritual';
import { LevelId, PlayMode } from '../../models/card';
import { Gesture, Move } from '../../models/game';
import { GameService } from '../../services/game';
import { track, trackOnce } from '../../shared/analytics';
import { loadNoteFont } from '../../shared/note-font';
import { SwipeCard } from '../../shared/swipe-card';
import { ScreenWake } from '../../shared/wake-lock';
import { CardFace } from './card-face';
import { GameFooter } from './game-footer';
import { OptionsMenu } from './options-menu';

/** How long the deal-in animation lasts, in milliseconds. Matches the CSS timings. */
const DEAL_MS = 1750;

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const DRAG_LABELS: Record<Gesture, string> = {
  next: 'Next card',
  back: 'Back',
  skip: 'Next level',
  tap: '',
};
const KEYS: Record<string, Gesture> = {
  ArrowLeft: 'next',
  ArrowRight: 'back',
  ArrowUp: 'skip',
  Enter: 'tap',
  ' ': 'tap',
};

/** The one screen of the game: the card, the line under it, the ⋯ menu and the burn ritual. */
@Component({
  selector: 'app-game',
  imports: [CardFace, GameFooter, OptionsMenu, SwipeCard, BurnRitual],
  templateUrl: './game.html',
  styleUrl: './game.scss',
  host: {
    '(document:keydown)': 'onKey($event)',
    '(document:pointerdown)': 'onDocumentPointer($event)',
  },
})
export class Game {
  protected readonly game = inject(GameService);
  protected readonly menuOpen = signal(false);
  protected readonly burning = signal(false);
  protected readonly dragLabel = signal('');
  /** True for a moment after the link is copied (laptops, where there is no share sheet). */
  protected readonly copied = signal(false);
  /** True for the moment the cards are dealt out when the game first opens. */
  protected readonly dealing = signal(false);
  protected readonly isEnd = computed(
    () => this.game.screen() === 'deck' && this.game.currentStep().kind === 'end',
  );
  protected readonly menuLevel = computed<LevelId | null>(() =>
    this.game.screen() === 'deck' ? this.game.currentLevel() : null,
  );

  private readonly card = viewChild.required(SwipeCard);
  private readonly pill = viewChild.required<ElementRef<HTMLElement>>('pill');
  private busy = false;
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  private dealTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    const wake = new ScreenWake();
    wake.start();
    // Fetch the burn paper's handwriting in the background, long before anyone reaches it.
    afterNextRender(() => this.warmUp());
    // On a fresh start, the cards are dealt out. A game already in progress opens straight away.
    if (this.game.screen() === 'welcome' && !prefersReducedMotion()) {
      this.dealing.set(true);
      this.dealTimer = setTimeout(() => this.dealing.set(false), DEAL_MS);
    }
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.copiedTimer);
      clearTimeout(this.dealTimer);
      wake.stop();
    });
  }

  /** Starts downloading the handwriting once the first screen has settled. */
  private warmUp(): void {
    const start = (): void => void loadNoteFont();
    if (typeof requestIdleCallback === 'function') requestIdleCallback(start, { timeout: 4000 });
    else setTimeout(start, 2000);
  }

  /** Plays a move: card leaves, the game updates, the next card arrives. */
  protected async run(move: Move): Promise<void> {
    if (this.busy) return;
    this.menuOpen.set(false);
    const card = this.card();
    if (move.kind === 'shake') return card.shake();
    if (move.kind === 'stay') return card.snap();
    this.busy = true;
    try {
      await card.out(move.exit);
      move.apply();
      card.enter(move.enter);
      this.trackProgress();
    } finally {
      this.busy = false;
    }
  }

  protected onGesture(g: Gesture): void {
    void this.run(this.game.resolve(g));
  }

  protected onDrag(g: Gesture | null): void {
    this.dragLabel.set(g && this.game.screen() !== 'welcome' ? DRAG_LABELS[g] : '');
  }

  protected chooseMode(mode: PlayMode): void {
    track(`reflect-mode-${mode}`);
    void this.run(this.game.chooseMode(mode));
  }

  protected changeMode(mode: PlayMode): void {
    this.game.setMode(mode);
  }

  protected undo(): void {
    this.onGesture('back');
  }

  protected jump(level: LevelId): void {
    void this.run(this.game.jumpToLevel(level));
  }

  /** Counts the first time someone reaches each level, and the end of the game. */
  private trackProgress(): void {
    if (this.game.screen() !== 'deck') return;
    const step = this.game.currentStep();
    if (step.kind === 'level' && step.level === 2) trackOnce('reflect-level-2');
    if (step.kind === 'level' && step.level === 3) trackOnce('reflect-level-3');
    if (step.kind === 'end') trackOnce('reflect-finished');
  }

  protected playAgain(): void {
    track('reflect-play-again');
    void this.run(this.game.restart());
  }

  /** Leaves the burn screen and moves on from the final card to the wrap card. */
  protected finishBurn(): void {
    this.burning.set(false);
    this.onGesture('next');
  }

  protected openBurn(): void {
    this.menuOpen.set(false);
    this.burning.set(true);
  }

  protected onKey(e: KeyboardEvent): void {
    if (this.burning()) return;
    if (e.key === 'Escape' && this.menuOpen()) {
      this.menuOpen.set(false);
      this.pill().nativeElement.focus();
      return;
    }
    const target = e.target as Element | null;
    if (target?.closest('button, textarea, input, a')) return;
    const g = KEYS[e.key];
    if (!g) return;
    e.preventDefault();
    this.onGesture(g);
  }

  protected onDocumentPointer(e: PointerEvent): void {
    const target = e.target as Element | null;
    if (this.menuOpen() && !target?.closest('app-options-menu, .pill')) this.menuOpen.set(false);
  }

  /** Opens the phone's share sheet when there is one, otherwise copies the link. */
  protected async share(): Promise<void> {
    this.menuOpen.set(false);
    track('reflect-share');
    const url = new URL('.', document.baseURI).href;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Reflect 2026',
          text: 'A card game for looking back on the year.',
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      this.copied.set(true);
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // Cancelled, or neither sharing nor copying is allowed here: nothing more to do.
    }
  }
}
