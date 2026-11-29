import { Card, LevelId, PlayMode } from '../models/card';
import { Step } from '../models/game';

/**
 * A game in progress, written to the player's own phone so closing the tab doesn't lose
 * their place. It holds only the shuffled card order, the current card and who is playing.
 */
export interface SavedGame {
  version: 1;
  mode: PlayMode;
  /** Each step as a short code: "level:2", a card id, or "end". */
  order: string[];
  position: number;
  history: number[];
}

export interface RestoredGame {
  mode: PlayMode;
  sequence: Step[];
  position: number;
  history: number[];
}

const MODES: readonly PlayMode[] = ['solo', 'partner', 'group'];

export function encodeGame(
  sequence: readonly Step[],
  position: number,
  history: readonly number[],
  mode: PlayMode,
): SavedGame {
  const order = sequence.map((s) =>
    s.kind === 'level' ? `level:${s.level}` : s.kind === 'card' ? s.card.id : 'end',
  );
  return { version: 1, mode, order, position, history: [...history] };
}

/**
 * Turns a saved game back into a deck. Returns null if anything looks wrong, for example
 * if the questions were edited since it was saved, so the player simply starts fresh.
 */
export function decodeGame(saved: unknown, cards: readonly Card[]): RestoredGame | null {
  if (!saved || typeof saved !== 'object') return null;
  const s = saved as Partial<SavedGame>;
  if (s.version !== 1 || !MODES.includes(s.mode as PlayMode)) return null;
  if (!Array.isArray(s.order) || !Array.isArray(s.history) || typeof s.position !== 'number')
    return null;

  const byId = new Map(cards.map((c) => [c.id, c]));
  const sequence: Step[] = [];
  const seen = new Set<string>();
  for (const code of s.order) {
    if (code === 'end') sequence.push({ kind: 'end' });
    else if (typeof code === 'string' && /^level:[123]$/.test(code)) {
      sequence.push({ kind: 'level', level: Number(code.slice(6)) as LevelId });
    } else {
      const card = typeof code === 'string' ? byId.get(code) : undefined;
      if (!card || seen.has(code)) return null;
      seen.add(code);
      sequence.push({ kind: 'card', card });
    }
  }
  if (seen.size !== cards.length) return null;

  const inRange = (n: unknown) =>
    Number.isInteger(n) && (n as number) >= 0 && (n as number) < sequence.length;
  if (!inRange(s.position) || !s.history.every(inRange)) return null;
  return { mode: s.mode as PlayMode, sequence, position: s.position, history: s.history };
}
