import { Service, computed, signal } from '@angular/core';
import { CARDS } from '../data/cards';
import {
  DECK_NAME,
  HOW_TO_PLAY,
  HOW_TO_PLAY_LEVELS,
  MODE_OPTIONS,
  PRACTICE,
  PRACTICE_TIP,
} from '../data/copy';
import { LEVELS, LEVEL_IDS } from '../data/levels';
import { LevelId, PlayMode } from '../models/card';
import { CardView, FooterView, Gesture, Move, Screen, Step, TouchHint } from '../models/game';
import { buildSequence, cardText } from './deck';
import { decodeGame, encodeGame } from './saved-game';
import { readFlag, readJson, removeKey, writeFlag, writeJson } from './storage';

/** Remembers on this device that the practice cards were done, so returning players skip them. */
const PRACTICE_DONE_KEY = 'reflect2026.practiceDone';
/** The game in progress, so closing the tab doesn't lose your place. */
const SAVED_GAME_KEY = 'reflect2026.game';

/** Shown on wildcards that everyone takes part in. */
const EVERYONE_LABEL: Record<PlayMode, string> = {
  solo: '',
  partner: 'You both play',
  group: 'Everyone plays',
};

const SHAKE: Move = { kind: 'shake' };
const STAY: Move = { kind: 'stay' };

/**
 * The whole game in one place: where you are in the deck, what the card shows,
 * and what each gesture does. Screens only display this and pass gestures in.
 *
 * Gestures do not change anything straight away. They return a Move that says how the
 * card should animate, plus an `apply` step the screen runs once the card has left.
 */
@Service()
export class GameService {
  readonly screen = signal<Screen>('welcome');
  readonly mode = signal<PlayMode>('group');
  readonly sequence = signal<readonly Step[]>(buildSequence(CARDS));
  readonly position = signal(0);
  readonly practiceStep = signal(1);
  private readonly history = signal<readonly number[]>([]);
  private practiceDone = readFlag(PRACTICE_DONE_KEY);
  /** Where to return after replaying the practice cards from the menu. */
  private resumeAt: { position: number; history: readonly number[] } | null = null;

  readonly currentStep = computed(() => this.sequence()[this.position()]);

  constructor() {
    // Pick up where this phone left off, straight onto the same card.
    const saved = decodeGame(readJson(SAVED_GAME_KEY), CARDS);
    if (saved) {
      this.mode.set(saved.mode);
      this.sequence.set(saved.sequence);
      this.position.set(saved.position);
      this.history.set(saved.history);
      this.screen.set('deck');
    }
  }

  readonly currentLevel = computed<LevelId>(() => {
    const step = this.currentStep();
    if (step.kind === 'level') return step.level;
    if (step.kind === 'card') return step.card.level;
    return 3;
  });

  readonly canUndo = computed(() => this.screen() === 'deck' && this.history().length > 0);

  readonly view = computed<CardView>(() => {
    const base = {
      headLeft: '',
      headRight: '',
      kicker: '',
      sub: '',
      cta: '',
      footer: DECK_NAME,
      offerBurn: false,
    };
    switch (this.screen()) {
      case 'welcome':
        return {
          ...base,
          look: 'red',
          layout: 'title',
          main: 'Reflect',
          sub: '2026',
          footer: `${CARDS.length} cards, ${LEVEL_IDS.length} levels`,
        };
      case 'howto':
        return {
          ...base,
          look: 'red',
          layout: 'lead',
          headLeft: 'How to play',
          headRight: MODE_OPTIONS.find((o) => o.mode === this.mode())?.label ?? '',
          main: HOW_TO_PLAY[this.mode()],
          sub: HOW_TO_PLAY_LEVELS,
        };
      case 'practice':
        return {
          ...base,
          look: 'practice',
          layout: 'lead',
          headLeft: 'Practice',
          headRight: `${this.practiceStep()} of ${PRACTICE.length}`,
          main: PRACTICE[this.practiceStep() - 1].text,
          sub: PRACTICE[this.practiceStep() - 1].detail ?? '',
        };
      case 'deck':
        return this.deckView();
    }
  });

  readonly footer = computed<FooterView>(() => {
    switch (this.screen()) {
      case 'welcome':
        return { kind: 'modes', options: MODE_OPTIONS };
      case 'howto':
        return { kind: 'tip', text: 'Tap the card to start.', canSkipPractice: false };
      case 'practice':
        return {
          kind: 'tip',
          text: PRACTICE_TIP,
          canSkipPractice: true,
        };
      case 'deck': {
        const step = this.currentStep();
        if (step.kind === 'end') return { kind: 'end' };
        const level = this.currentLevel();
        const { index, total } = this.placeInLevel();
        const fill = (k: LevelId) => (k < level ? 1 : k > level ? 0 : index / total);
        return {
          kind: 'progress',
          fills: [fill(1), fill(2), fill(3)],
          label:
            step.kind === 'level'
              ? `Level ${level} of ${LEVEL_IDS.length}`
              : `${index} of ${total}`,
        };
      }
    }
  });

  readonly touchHint = computed<TouchHint>(() => {
    if (this.screen() === 'howto') return 'tap';
    if (this.screen() === 'practice') return PRACTICE[this.practiceStep() - 1].hint;
    return 'none';
  });

  /** On the last practice card the ⋯ button gently pulses to show where it is. */
  readonly highlightMenu = computed(
    () => this.screen() === 'practice' && this.practiceStep() === PRACTICE.length,
  );

  // ---------- Gestures ----------

  /** Works out what a tap or swipe does on the current card. */
  resolve(gesture: Gesture): Move {
    switch (this.screen()) {
      case 'welcome':
        return SHAKE;
      case 'howto':
        return this.resolveHowTo(gesture);
      case 'practice':
        return this.resolvePractice(gesture);
      case 'deck':
        return this.resolveDeck(gesture);
    }
  }

  chooseMode(mode: PlayMode): Move {
    return this.move('left', 'rise', () => {
      this.mode.set(mode);
      this.screen.set('howto');
    });
  }

  /** Changes who is playing without moving the card (from the menu). */
  setMode(mode: PlayMode): void {
    this.mode.set(mode);
    this.save();
  }

  jumpToLevel(level: LevelId): Move {
    const target = this.sequence().findIndex((s) => s.kind === 'level' && s.level === level);
    return this.move('up', 'rise', () => {
      if (this.screen() === 'deck') this.pushHistory();
      this.screen.set('deck');
      this.position.set(target);
    });
  }

  /** Jumps straight to the card that closes the deck (the burn ritual). Undo comes back. */
  jumpToFinalCard(): Move {
    const target = this.sequence().findIndex((s) => s.kind === 'card' && !!s.card.alwaysLast);
    if (target < 0) return SHAKE;
    return this.move('up', 'rise', () => {
      if (this.screen() === 'deck') this.pushHistory();
      this.screen.set('deck');
      this.position.set(target);
    });
  }

  replayPractice(): Move {
    return this.move('left', 'rise', () => {
      this.resumeAt =
        this.screen() === 'deck' ? { position: this.position(), history: this.history() } : null;
      this.practiceStep.set(1);
      this.screen.set('practice');
    });
  }

  skipPractice(): Move {
    return this.move('left', 'rise', () => this.finishPractice());
  }

  restart(): Move {
    return this.move('left', 'rise', () => {
      this.sequence.set(buildSequence(CARDS));
      this.position.set(0);
      this.history.set([]);
      this.resumeAt = null;
      this.screen.set('welcome');
    });
  }

  // ---------- Internals ----------

  private resolveHowTo(gesture: Gesture): Move {
    if (gesture === 'tap' || gesture === 'next') {
      return this.move('left', 'rise', () => {
        if (this.practiceDone) this.startDeck();
        else {
          this.resumeAt = null;
          this.practiceStep.set(1);
          this.screen.set('practice');
        }
      });
    }
    if (gesture === 'back')
      return this.move('right', 'from-left', () => this.screen.set('welcome'));
    return STAY;
  }

  private resolvePractice(gesture: Gesture): Move {
    const stepNumber = this.practiceStep();
    if (!PRACTICE[stepNumber - 1].accepts.includes(gesture)) return SHAKE;
    if (stepNumber === PRACTICE.length)
      return this.move('left', 'rise', () => this.finishPractice());
    const advance = () => this.practiceStep.set(stepNumber + 1);
    if (gesture === 'back') return this.move('right', 'from-left', advance);
    if (gesture === 'skip') return this.move('up', 'rise', advance);
    return this.move('left', 'rise', advance);
  }

  private resolveDeck(gesture: Gesture): Move {
    const step = this.currentStep();
    if (gesture === 'tap') {
      if (step.kind === 'level') return this.move('flip', 'flip', () => this.advance());
      if (step.kind === 'end') return STAY;
      gesture = 'next';
    }
    if (gesture === 'next') {
      if (step.kind === 'end') return SHAKE;
      return this.move('left', 'rise', () => this.advance());
    }
    if (gesture === 'back') {
      const past = this.history();
      if (!past.length) return SHAKE;
      return this.move('right', 'from-left', () => {
        this.position.set(past[past.length - 1]);
        this.history.set(past.slice(0, -1));
      });
    }
    const here = this.position();
    const seq = this.sequence();
    let target = seq.findIndex((s, i) => i > here && s.kind !== 'card');
    if (target < 0) return SHAKE;
    // Never skip past a closing card such as the burn ritual: land on it first.
    const closing = seq.findIndex(
      (s, i) => i > here && i < target && s.kind === 'card' && !!s.card.alwaysLast,
    );
    if (closing >= 0) target = closing;
    if (target < 0) return SHAKE;
    return this.move('up', 'rise', () => {
      this.pushHistory();
      this.position.set(target);
    });
  }

  private deckView(): CardView {
    const step = this.currentStep();
    const base = {
      headLeft: '',
      headRight: '',
      kicker: '',
      sub: '',
      cta: '',
      footer: DECK_NAME,
      offerBurn: false,
    };
    if (step.kind === 'level') {
      const level = LEVELS[step.level];
      return {
        ...base,
        look: 'level',
        layout: 'level',
        kicker: `Level ${step.level}`,
        main: level.name,
        sub: level.description,
        cta: step.level === 1 ? 'Tap to begin' : 'Tap to go deeper',
        footer: '',
      };
    }
    if (step.kind === 'end') {
      return {
        ...base,
        look: 'red',
        layout: 'end',
        main: "That's a wrap on 2026.",
        sub: 'Thanks for reflecting. Same time next year?',
      };
    }
    const card = step.card;
    const text = cardText(card, this.mode());
    if (card.kind === 'question') {
      return {
        ...base,
        look: 'red',
        layout: 'question',
        headLeft: LEVELS[card.level].name,
        main: text,
      };
    }
    return {
      ...base,
      look: 'paper',
      layout: 'question',
      headLeft: 'Wildcard',
      headRight: card.allPlayers ? EVERYONE_LABEL[this.mode()] : '',
      main: card.question ?? text,
      sub: card.question ? text : '',
      offerBurn: card.ritual === 'burn',
    };
  }

  /** Which card of its level the current card is (0 on the level's title card). */
  private placeInLevel(): { index: number; total: number } {
    const level = this.currentLevel();
    const seq = this.sequence();
    const start = seq.findIndex((s) => s.kind === 'level' && s.level === level);
    const total = seq.filter((s) => s.kind === 'card' && s.card.level === level).length;
    return { index: this.position() - start, total };
  }

  private startDeck(): void {
    this.position.set(0);
    this.history.set([]);
    this.screen.set('deck');
  }

  private finishPractice(): void {
    this.practiceDone = true;
    writeFlag(PRACTICE_DONE_KEY, true);
    const resume = this.resumeAt;
    this.resumeAt = null;
    if (resume) {
      this.position.set(resume.position);
      this.history.set(resume.history);
      this.screen.set('deck');
    } else {
      this.startDeck();
    }
  }

  private advance(): void {
    this.pushHistory();
    this.position.update((p) => p + 1);
  }

  private pushHistory(): void {
    this.history.update((h) => [...h, this.position()]);
  }

  private move(
    exit: Extract<Move, { kind: 'move' }>['exit'],
    enter: Extract<Move, { kind: 'move' }>['enter'],
    apply: () => void,
  ): Move {
    return {
      kind: 'move',
      exit,
      enter,
      apply: () => {
        apply();
        this.save();
      },
    };
  }

  /** Remembers the deck in progress on this phone. Back on the start card, it forgets it. */
  private save(): void {
    if (this.screen() === 'deck') {
      writeJson(
        SAVED_GAME_KEY,
        encodeGame(this.sequence(), this.position(), this.history(), this.mode()),
      );
    } else if (this.screen() === 'welcome') {
      removeKey(SAVED_GAME_KEY);
    }
  }
}
