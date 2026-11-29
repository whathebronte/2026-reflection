import { describe, expect, it } from 'vitest';
import { CARDS } from '../data/cards';
import { buildSequence } from './deck';
import { decodeGame, encodeGame } from './saved-game';

describe('saved game', () => {
  const sequence = buildSequence(CARDS);

  it('round-trips the exact card order, position and history', () => {
    const saved = JSON.parse(JSON.stringify(encodeGame(sequence, 5, [0, 1, 2, 3, 4], 'partner')));
    const restored = decodeGame(saved, CARDS);
    expect(restored?.mode).toBe('partner');
    expect(restored?.position).toBe(5);
    expect(restored?.history).toEqual([0, 1, 2, 3, 4]);
    expect(restored?.sequence).toEqual(sequence);
  });

  it('starts fresh if the questions changed since saving', () => {
    const saved = encodeGame(sequence, 3, [], 'group');
    expect(decodeGame(saved, CARDS.slice(1))).toBeNull();
    expect(
      decodeGame(
        { ...saved, order: saved.order.map((c) => (c === CARDS[0].id ? 'gone' : c)) },
        CARDS,
      ),
    ).toBeNull();
  });

  it('ignores broken or tampered data', () => {
    expect(decodeGame(null, CARDS)).toBeNull();
    expect(decodeGame('nonsense', CARDS)).toBeNull();
    expect(
      decodeGame({ ...encodeGame(sequence, 3, [], 'group'), position: 999 }, CARDS),
    ).toBeNull();
    expect(
      decodeGame({ ...encodeGame(sequence, 3, [], 'group'), mode: 'everyone' }, CARDS),
    ).toBeNull();
  });
});
