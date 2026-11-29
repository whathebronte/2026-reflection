import { Card, LevelId, PlayMode } from './card';

/** One position in the shuffled deck: a level's title card, a card, or the closing card. */
export type Step =
  { kind: 'level'; level: LevelId } | { kind: 'card'; card: Card } | { kind: 'end' };

/** Which screen of the game is showing. */
export type Screen = 'welcome' | 'howto' | 'practice' | 'deck';

/** What the player did to the card. */
export type Gesture = 'tap' | 'next' | 'back' | 'skip';

/** How the current card leaves the screen. */
export type ExitMotion = 'left' | 'right' | 'up' | 'flip';

/** How the next card arrives. */
export type EnterMotion = 'rise' | 'from-left' | 'flip';

/**
 * The result of a gesture. Either the card moves (exit, then apply the change, then enter),
 * or it refuses with a little shake, or it simply springs back.
 */
export type Move =
  | { kind: 'move'; exit: ExitMotion; enter: EnterMotion; apply: () => void }
  | { kind: 'shake' }
  | { kind: 'stay' };

/** Everything the card face needs to draw itself. */
export interface CardView {
  look: 'red' | 'paper' | 'practice' | 'level';
  headLeft: string;
  headRight: string;
  /** Hidden label slot keeps the layout identical on every card. */
  layout: 'title' | 'question' | 'level' | 'lead' | 'end';
  /** Small line above the main text, used on level cards. */
  kicker: string;
  main: string;
  sub: string;
  /** A "Tap to begin" style prompt drawn on the card. */
  cta: string;
  footer: string;
  offerBurn: boolean;
}

/** What sits in the quiet line under the card. */
export type FooterView =
  | { kind: 'modes'; options: readonly { mode: PlayMode; label: string; hint: string }[] }
  | { kind: 'tip'; text: string; canSkipPractice: boolean }
  | { kind: 'progress'; fills: readonly [number, number, number]; label: string }
  | { kind: 'end' };

export type TouchHint = 'tap' | 'left' | 'right' | 'up' | 'none';
