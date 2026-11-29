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
    name: 'The Next Chapter',
    description: 'Look ahead: what you will carry forward and what you will leave behind.',
  },
};

export const LEVEL_IDS: readonly LevelId[] = [1, 2, 3];
