import { describe, expect, it } from 'vitest';
import { CARDS } from '../data/cards';
import { Card } from '../models/card';
import { buildSequence, cardText, shuffle } from './deck';

describe('shuffle', () => {
  it('keeps every item exactly once', () => {
    const out = shuffle([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('does not change the original list', () => {
    const list = [1, 2, 3];
    shuffle(list, () => 0);
    expect(list).toEqual([1, 2, 3]);
  });
});

describe('buildSequence', () => {
  const seq = buildSequence(CARDS);

  it('holds all 30 cards plus 3 level cards and a closing card', () => {
    expect(CARDS.length).toBe(30);
    expect(seq.length).toBe(34);
    expect(seq.at(-1)).toEqual({ kind: 'end' });
  });

  it('opens each level with its title card and keeps cards in their own level', () => {
    let level = 0;
    for (const step of seq) {
      if (step.kind === 'level') {
        expect(step.level).toBe(level + 1);
        level = step.level;
      } else if (step.kind === 'card') {
        expect(step.card.level).toBe(level);
      }
    }
    expect(level).toBe(3);
  });
});

describe('closing cards', () => {
  it('always ends Level 3 with the burn ritual card, however the deck is shuffled', () => {
    for (let i = 0; i < 20; i++) {
      const seq = buildSequence(CARDS);
      const beforeEnd = seq.at(-2);
      expect(beforeEnd?.kind === 'card' && beforeEnd.card.id).toBe('l3-wild-burn');
    }
  });
});

describe('cardText', () => {
  const wild = CARDS.find((c) => c.kind === 'wildcard') as Card;

  it('uses group, partner and solo wording for wildcards', () => {
    if (wild.kind !== 'wildcard') throw new Error('expected a wildcard');
    expect(cardText(wild, 'group')).toBe(wild.text);
    expect(cardText(wild, 'partner')).toBe(wild.partnerText);
    expect(cardText(wild, 'solo')).toBe(wild.soloText);
  });

  it('shows questions the same way for everyone', () => {
    const q = CARDS.find((c) => c.kind === 'question') as Card;
    expect(cardText(q, 'solo')).toBe(cardText(q, 'group'));
  });
});
