/**
 * The shapes of everything in the deck.
 * Think of these as the "rules" for what a card or a level must contain.
 */

/** The three levels. Players always start at 1 and move up when ready. */
export type LevelId = 1 | 2 | 3;

/** How the game is being played: passed around a group, or alone. */
export type PlayMode = 'group' | 'solo';

/** A level, like the title card at the front of each pile in the physical deck. */
export interface Level {
  id: LevelId;
  /** e.g. "Connection" */
  name: string;
  /** One line shown on the level's title card. */
  description: string;
}

/** Where a card came from, so we can tell the two decks apart later. */
export type CardSource = 'physical cards' | '2025 app';

/** A normal question everyone answers in turn. */
export interface QuestionCard {
  id: string;
  kind: 'question';
  level: LevelId;
  text: string;
  source: CardSource;
}

/** An action card. Wildcards can have different wording for solo play. */
export interface WildCard {
  id: string;
  kind: 'wildcard';
  level: LevelId;
  /** Wording used in group mode. */
  text: string;
  /** Wording used in solo mode. */
  soloText: string;
  /** True when every player takes part, not only the person who drew it. */
  allPlayers: boolean;
  /** Optional on-screen ritual offered with this card. */
  ritual?: 'burn';
  source: CardSource;
}

export type Card = QuestionCard | WildCard;
