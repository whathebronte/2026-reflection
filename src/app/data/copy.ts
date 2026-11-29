import { PlayMode } from '../models/card';
import { Gesture, TouchHint } from '../models/game';

/** The three answers to "Who's playing?". */
export const MODE_OPTIONS: readonly { mode: PlayMode; label: string; hint: string }[] = [
  { mode: 'solo', label: 'Just me', hint: 'Solo' },
  { mode: 'partner', label: 'Two of us', hint: 'Partner' },
  { mode: 'group', label: 'A group', hint: '3 or more' },
];

/** The first line of the "How to play" card, for each kind of game. */
export const HOW_TO_PLAY: Record<PlayMode, string> = {
  solo: 'Find a quiet spot. Read each card and take your time with it.',
  partner: 'Take turns reading a card to each other. You both answer, then swap.',
  group: 'Pass the phone around. Read the card out loud and answer first. Anyone can jump in.',
};

export const HOW_TO_PLAY_LEVELS =
  "Three levels. Start light, go deeper when you're ready. You can always pass.";

/** One practice card per gesture. The real deck waits until these are done or skipped. */
export interface PracticeStep {
  text: string;
  hint: TouchHint;
  /** The gestures that count as doing it right. */
  accepts: readonly Gesture[];
}

export const PRACTICE: readonly PracticeStep[] = [
  { text: 'Tap this card to flip it.', hint: 'tap', accepts: ['tap'] },
  {
    text: 'Swipe left for the next card. Tapping works too.',
    hint: 'left',
    accepts: ['next', 'tap'],
  },
  {
    text: 'Changed your mind? Swipe right to bring a card back.',
    hint: 'right',
    accepts: ['back'],
  },
  { text: 'Swipe up to skip ahead to the next level.', hint: 'up', accepts: ['skip'] },
  {
    text: 'Levels, restart and sharing live in ⋯ up top. Tap to start the real deck.',
    hint: 'none',
    accepts: ['tap', 'next'],
  },
];

export const DECK_NAME = 'Reflect 2026';
