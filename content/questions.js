// 2026 Reflection: master question list
// Each question has:
//   text   - the question shown on the card
//   level  - which level it belongs to (filled in once the physical card levels are shared)
//   source - where it came from: "2025 app", "physical cards", or "both"
//
//   type   - "question" (default) or "wildcard" (an action card, e.g. for all players)
//
// Physical cards are transcribed as written. Wording polish comes later.

const LEVELS = {
  1: { name: null },               // name still to come from the physical cards
  2: { name: "Connection" },
  3: { name: "The Next Chapter" },
};

const QUESTIONS = [
  // From the 2025 app (no levels existed in that version)
  { text: "What did I change my mind on this year?", level: null, source: "2025 app" },
  { text: "What created energy this year?", level: null, source: "2025 app" },
  { text: "What drained energy this year?", level: null, source: "2025 app" },
  { text: "What did I not do because of fear?", level: null, source: "2025 app" },
  { text: "What were my greatest hits & worst misses?", level: null, source: "2025 app" },
  { text: "What did I learn this year?", level: null, source: "2025 app" },
  { text: "What was the single biggest surprise of the year?", level: null, source: "2025 app" },
  { text: "What habit am I most proud of starting or breaking?", level: null, source: "2025 app" },
  { text: "What simple pleasure did I appreciate the most this year?", level: null, source: "2025 app" },
  { text: "What is a mistake I made that I don't regret?", level: null, source: "2025 app" },
  { text: "What advice would my past self be proud of me for taking?", level: null, source: "2025 app" },
  { text: "What skill or piece of knowledge became most useful to me this year?", level: null, source: "2025 app" },
  { text: "What challenged me the most this year?", level: null, source: "2025 app" },
  { text: "What boundary did I set (or fail to set)?", level: null, source: "2025 app" },
  { text: "What is the one thing I need to forgive myself (or someone else) for to move forward?", level: null, source: "2025 app" },
  { text: "What am I most proud of this year?", level: null, source: "2025 app" },
  { text: "What am I most thankful for this year?", level: null, source: "2025 app" },
  { text: "What advice would I give my future self?", level: null, source: "2025 app" },

  // From the physical cards
  { text: "What made you smile the most this year?", level: 1, source: "physical cards" },
  { text: "Who or what brought you the most joy this year?", level: 1, source: "physical cards" },
  { text: "What's one thing you wish you had done more of this year?", level: 1, source: "physical cards" },
  { text: "If this year were a chapter in your life, what would the title be?", level: 1, source: "physical cards" },
  { text: "What's one thing you're proud of accomplishing this year?", level: 1, source: "physical cards" },
  { text: "What's something you did this year that scared you but was worth it?", level: 1, source: "physical cards" },
  { text: "What's one thing you're grateful for this year that you didn't expect?", level: 1, source: "physical cards" },
  { text: "Share a photo from this year that means a lot to you. All players.", level: 1, source: "physical cards", type: "wildcard" },

  { text: "What are you craving for?", level: 2, source: "physical cards" },
  { text: "What did you let go of this year that you thought you never could?", level: 2, source: "physical cards" },
  { text: "When did you feel most vulnerable this year?", level: 2, source: "physical cards" },
  { text: "What's a boundary you set this year?", level: 2, source: "physical cards" },
  { text: "What's one way you've grown in your relationships this year?", level: 2, source: "physical cards" },
  { text: "What's something you learned about yourself through relationships this year?", level: 2, source: "physical cards" },
  { text: "What's a conversation you had this year that changed your perspective?", level: 2, source: "physical cards" },
  { text: "Who or what surprised you the most this year, and why?", level: 2, source: "physical cards" },
  { text: "Point to someone at the table and share one thing about them that inspires you.", level: 2, source: "physical cards", type: "wildcard" },

  { text: "What's one truth about yourself you want to embrace next year?", level: 3, source: "physical cards" },
  { text: "If you would give yourself one piece of advice for next year, what would it be?", level: 3, source: "physical cards" },
  { text: "If your life next year was a story, what would you want the plot twist to be?", level: 3, source: "physical cards" },
  { text: "What do you want to forgive yourself for?", level: 3, source: "physical cards" },
  { text: "What's something you want to say \"yes\" and \"no\" to more often next year?", level: 3, source: "physical cards" },
  { text: "What's something you want to leave behind?", level: 3, source: "physical cards" },
  { text: "Write down one fear you want to leave behind. Fold it and put it in the centre. All players.", level: 3, source: "physical cards", type: "wildcard" },
];
