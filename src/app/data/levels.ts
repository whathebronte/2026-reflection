import { Level, LevelId } from '../models/card';

export const LEVELS: Record<LevelId, Level> = {
  1: {
    id: 1,
    name: 'Reflection',
    description: 'Look back at the year: the highlights, the joys, the wins.',
  },
  2: {
    id: 2,
    name: 'Connection',
    description: 'Go a little deeper: the people, the lessons, the vulnerable bits.',
  },
  3: {
    id: 3,
    // The non-breaking space keeps "Chapter" from sitting alone on its own line.
    name: 'The Next\u00A0Chapter',
    description: 'Look ahead: what you carry forward and what you leave behind.',
  },
};

export const LEVEL_IDS: readonly LevelId[] = [1, 2, 3];
