# Reflect 2026

A card game for looking back on the year. Play solo, as a pair, or pass the phone around a group.
It combines Danil's handwritten physical deck with the best questions from the 2025 web version.

Will live at: https://danilpalma.com/2026-reflection/

## How it plays

- **Start:** the first card asks who's playing (just me, two of us, a group). Wildcards reword themselves to fit.
- **Practice cards:** first-time players get five dark practice cards that teach each gesture. The real deck starts fresh afterwards, so nobody loses a question. Return visits on the same phone skip straight to the deck.
- **Three levels:** Reflection, Connection, The Next Chapter. 30 cards: 11, 11 and 8. The burn-ritual wildcard always closes Level 3.
- **Gestures:** tap or swipe left for the next card, swipe right to undo, swipe up to skip to the next level. Arrow keys and Enter work on a laptop.
- **⋯ menu:** undo, jump to a level, change who's playing, replay the practice, shuffle and restart, share the link.
- **Burn ritual:** the Level 3 wildcard offers "Burn it on screen": type a fear on paper and watch it burn.

## Changing the questions

All cards are in [`src/app/data/cards.ts`](src/app/data/cards.ts), one line per question. Edit the text, delete a line, or copy a line to add one (give it a new `id`). Level names and descriptions are in [`src/app/data/levels.ts`](src/app/data/levels.ts).

## Privacy and safety

- **No accounts, database or cookies.** The only thing remembered (on the player's own phone) is the game in progress and that the practice cards were done.
- **Anonymous page-view counts.** A small [GoatCounter](https://www.goatcounter.com/) script counts visits, with no cookies and no personal profile. Dashboard: https://danilpalma.goatcounter.com
- **A few fixed event counts.** The game counts moments like "picked solo", "reached Level 2", "finished", "used the burn" and "tapped Share". Only these fixed names are ever sent, in code that cannot carry free text, so nothing anyone types can be included.
- **The burn ritual's words never leave the screen.** They are drawn on the canvas, then cleared.
- **Almost no third-party requests.** The font ships with the app, so visitors' devices never contact Google. The only outside requests are the GoatCounter script and its visit count.
- **Hard to knock over.** It is a set of static files served by GitHub Pages' global network. There is no server or database for a bot to overload.
- **Strict security policy.** The build adds a Content Security Policy that only allows the app's own scripts to run.

## What it costs

Nothing. GitHub Pages hosting is free for this.

## Run it on your computer

Needs Node.js 22 or 24.

```bash
npm install
npm start          # then open http://localhost:4200
npm test -- --watch=false
npm run lint
```

## Publishing

Every change merged into `main` is tested and published automatically by GitHub Actions (see the **Actions** tab, about 3 minutes).

One-time setup: on GitHub open this repo > **Settings > Pages**, and under **Build and deployment > Source** choose **GitHub Actions**. Because the account's main site uses danilpalma.com, this repo appears at danilpalma.com/2026-reflection/.

## How it's built

Angular 22 (standalone components, signals, zoneless), TypeScript strict mode, Vitest for tests.

| Folder | What's inside |
|---|---|
| `src/app/models` | The shapes of the data: a card, a level, what the screen shows |
| `src/app/data` | The deck, the levels and the on-screen wording |
| `src/app/services` | The game rules (what each gesture does) and deck shuffling |
| `src/app/features/game` | The card screen, the line under the card, and the ⋯ menu |
| `src/app/features/burn-ritual` | The "Leave it behind" screen |
| `src/app/shared` | The swipe gestures and the burning-paper animation |
| `mockups` | The clickable design mock the build was based on |

**Data shapes, in plain words:** a *card* has a level (1 to 3), its text, and where it came from. A *wildcard* also has a version of its text for two people and for one person, and says whether everyone plays. A *level* has a name and a one-line description.
