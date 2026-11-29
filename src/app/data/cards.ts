import { Card } from '../models/card';

/**
 * The full deck.
 *
 * Physical cards are transcribed from the handwritten deck.
 * Cards marked "2025 app" are the shortlisted questions from the 2025 web version,
 * reworded to "you" to match the physical cards. Remove any line to drop a card.
 */
export const CARDS: readonly Card[] = [
  // Level 1: Reflection
  {
    id: 'l1-smile',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: 'What made you smile the most this year?',
  },
  {
    id: 'l1-joy',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: 'Who or what brought you the most joy this year?',
  },
  {
    id: 'l1-wish-more',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: "What's one thing you wish you had done more of this year?",
  },
  {
    id: 'l1-chapter-title',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: 'If this year were a chapter in your life, what would the title be?',
  },
  {
    id: 'l1-proud',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: "What's one thing you're proud of accomplishing this year?",
  },
  {
    id: 'l1-scared-worth-it',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: "What's something you did this year that scared you but was worth it?",
  },
  {
    id: 'l1-grateful',
    kind: 'question',
    level: 1,
    source: 'physical cards',
    text: "What's one thing you're grateful for this year that you didn't expect?",
  },
  {
    id: 'l1-wild-photo',
    kind: 'wildcard',
    level: 1,
    source: 'physical cards',
    allPlayers: true,
    text: 'Share a photo from this year that means a lot to you.',
    partnerText: 'Share a photo from this year that means a lot to you.',
    soloText: 'Find a photo from this year that means a lot to you. What story does it tell?',
  },
  {
    id: 'l1-energy',
    kind: 'question',
    level: 1,
    source: '2025 app',
    text: 'What gave you energy this year?',
  },
  {
    id: 'l1-drained',
    kind: 'question',
    level: 1,
    source: '2025 app',
    text: 'What drained your energy this year?',
  },
  {
    id: 'l1-habit',
    kind: 'question',
    level: 1,
    source: '2025 app',
    text: 'What habit are you most proud of starting or breaking this year?',
  },

  // Level 2: Connection
  {
    id: 'l2-craving',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: 'What are you craving for?',
  },
  {
    id: 'l2-let-go',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: 'What did you let go of this year that you thought you never could?',
  },
  {
    id: 'l2-vulnerable',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: 'When did you feel most vulnerable this year?',
  },
  {
    id: 'l2-boundary',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: "What's a boundary you set this year?",
  },
  {
    id: 'l2-grown-relationships',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: "What's one way you've grown in your relationships this year?",
  },
  {
    id: 'l2-learned-relationships',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: "What's something you learned about yourself through relationships this year?",
  },
  {
    id: 'l2-conversation',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: "What's a conversation you had this year that changed your perspective?",
  },
  {
    id: 'l2-surprised',
    kind: 'question',
    level: 2,
    source: 'physical cards',
    text: 'Who or what surprised you the most this year, and why?',
  },
  {
    id: 'l2-wild-inspire',
    kind: 'wildcard',
    level: 2,
    source: 'physical cards',
    allPlayers: false,
    text: 'Point to someone at the table and share one thing about them that inspires you.',
    partnerText: 'Tell your partner one thing about them that inspires you.',
    soloText:
      'Think of someone who inspired you this year. What was it about them, and have you told them?',
  },
  {
    id: 'l2-changed-mind',
    kind: 'question',
    level: 2,
    source: '2025 app',
    text: 'What did you change your mind about this year?',
  },
  {
    id: 'l2-challenged',
    kind: 'question',
    level: 2,
    source: '2025 app',
    text: 'What challenged you the most this year?',
  },

  // Level 3: The Next Chapter
  {
    id: 'l3-truth',
    kind: 'question',
    level: 3,
    source: 'physical cards',
    text: "What's one truth about yourself you want to embrace next year?",
  },
  {
    id: 'l3-advice',
    kind: 'question',
    level: 3,
    source: 'physical cards',
    text: 'If you could give yourself one piece of advice for next year, what would it be?',
  },
  {
    id: 'l3-plot-twist',
    kind: 'question',
    level: 3,
    source: 'physical cards',
    text: 'If your life next year was a story, what would you want the plot twist to be?',
  },
  {
    id: 'l3-forgive',
    kind: 'question',
    level: 3,
    source: 'physical cards',
    text: 'What do you want to forgive yourself for?',
  },
  {
    id: 'l3-yes-no',
    kind: 'question',
    level: 3,
    source: 'physical cards',
    text: 'What\'s something you want to say "yes" and "no" to more often next year?',
  },
  {
    id: 'l3-leave-behind',
    kind: 'question',
    level: 3,
    source: 'physical cards',
    text: "What's something you want to leave behind?",
  },
  {
    id: 'l3-wild-burn',
    kind: 'wildcard',
    level: 3,
    source: 'physical cards',
    allPlayers: true,
    ritual: 'burn',
    alwaysLast: true,
    text: 'Write down one thing you want to leave behind. Fold it, put it in the centre, then burn them together.',
    partnerText:
      'Each write down one thing you want to leave behind. Fold them up, then burn them together.',
    soloText: 'Write down one thing you want to leave behind, then burn it.',
  },
  {
    id: 'l3-fear',
    kind: 'question',
    level: 3,
    source: '2025 app',
    text: 'What did fear stop you from doing this year, and will you do it next year?',
  },
];
