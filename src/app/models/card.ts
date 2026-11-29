/**
 * The shapes of everything in the deck.
 * Think of these as the rules for what a card or a level must contain.
 */

/** The three levels. Players always start at 1 and move up when ready. */
export type LevelId = 1 | 2 | 3;

/** Who is playing: one person, two people, or a group passing the phone. */
export type PlayMode = 'solo' | 'partner' | 'group';

/** A level, like the title card at the front of each pile in the physical deck. */
export interface Level {
  id: LevelId;
  /** For example "Connection". */
  name: string;
  /** One line shown on the level's title card. */
  description: string;
}

/** Where a card came from, so the two original decks can be told apart. */
export type CardSource = 'physical cards' | '2025 app' | 'new';

/** A normal question. */
export interface QuestionCard {
  id: string;
  kind: 'question';
  level: LevelId;
  text: string;
  /** Always the final card of its level, never shuffled, and never skipped past. */
  alwaysLast?: boolean;
  source: CardSource;
}

/** An action card. Its wording changes with who is playing. */
export interface WildCard {
  id: string;
  kind: 'wildcard';
  level: LevelId;
  /** Optional question shown first, with the instructions below it. */
  question?: string;
  /** Wording for a group. */
  text: string;
  /** Wording for two people. */
  partnerText: string;
  /** Wording for one person. */
  soloText: string;
  /** True when everyone takes part, not only the person holding the phone. */
  allPlayers: boolean;
  /** Optional on-screen ritual offered with this card. */
  ritual?: 'burn';
  /** Always the final card of its level, never shuffled, and never skipped past. */
  alwaysLast?: boolean;
  source: CardSource;
}

export type Card = QuestionCard | WildCard;
