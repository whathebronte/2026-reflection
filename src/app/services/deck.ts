import { Card, PlayMode } from '../models/card';
import { Step } from '../models/game';
import { LEVEL_IDS } from '../data/levels';

/** Returns a shuffled copy (Fisher-Yates). `random` can be swapped out in tests. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Lays the deck out in play order: each level's title card followed by that level's
 * cards in random order, then a closing card. Cards marked `alwaysLast` close their level.
 */
export function buildSequence(cards: readonly Card[], random: () => number = Math.random): Step[] {
  const steps: Step[] = [];
  for (const level of LEVEL_IDS) {
    steps.push({ kind: 'level', level });
    const inLevel = cards.filter((c) => c.level === level);
    const ordered = [
      ...shuffle(
        inLevel.filter((c) => !c.alwaysLast),
        random,
      ),
      ...inLevel.filter((c) => c.alwaysLast),
    ];
    for (const card of ordered) {
      steps.push({ kind: 'card', card });
    }
  }
  steps.push({ kind: 'end' });
  return steps;
}

/** The wording to show for a card, depending on who is playing. */
export function cardText(card: Card, mode: PlayMode): string {
  if (card.kind === 'question') return card.text;
  if (mode === 'solo') return card.soloText;
  if (mode === 'partner') return card.partnerText;
  return card.text;
}
