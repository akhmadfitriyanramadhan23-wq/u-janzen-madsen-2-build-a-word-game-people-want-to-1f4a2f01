// The forge's rules: chapters, patrons, scoring, shop. One file, one job: numbers only,
// no DOM and no state. The engine reads these and the words file to run a chapter.
export const STEP = 1 / 60;

/** Points for a forged word of this length, before ember, chain and chapter bonuses. */
export const BASE_POINTS = { 3: 10, 4: 20, 5: 35, 6: 55, 7: 80, 8: 110, 9: 140, 10: 175 };

/** Ink a chapter starts with; every guess drinks ink, a wrong guess drinks double. */
export const INK_PER_CHAPTER = 12;
export const INK_COST_GUESS = 1;
export const INK_COST_WRONG = 2;

/** Seconds on a chapter's clock (chapter 5, the Blitz, overrides this). */
export const SECONDS_PER_CHAPTER = 120;

/** Chain multiplier caps at x5: five linked words in a row is the hottest the forge gets. */
export const CHAIN_CAP = 5;

/** Coins are minted from points at this rate, live, as words are forged. */
export const COINS_PER_POINT = 0.25;

/** The five patrons of the campaign. Each chapter forges words from one ore word, under
 *  one twist the patron demands. Quotas were tuned against the dictionary: a greedy
 *  near-optimal chapter scores roughly 3-5x its quota, so a good player clears it
 *  with room while a careless one fails. */
export const CHAPTERS = [
  {
    id: 1,
    patron: 'Barnaby Quill',
    title: 'the Postmaster',
    ore: 'LANTERN',
    ember: 'A',
    quota: 600,
    seconds: 120,
    twist: 'LEARN THE FORGE',
    twistText: 'No twist yet — forge any word from LANTERN. Words with the ember letter A score double.',
    blurb: '"My letters arrive by the cartload, smith. Forge me words worth posting."',
  },
  {
    id: 2,
    patron: 'Madame Vex',
    title: 'the Riddler',
    ore: 'WORKSHOP',
    ember: 'O',
    quota: 900,
    seconds: 120,
    twist: 'FOUR LETTERS OR MORE',
    twistText: 'Madame Vex scoffs at short words: only words of 4+ letters score. The ember letter O still doubles.',
    blurb: '"Three letters? A riddle needs room to breathe. Four at least, smith."',
  },
  {
    id: 3,
    patron: 'Captain Brine',
    title: 'the Cartographer',
    ore: 'STARLIGHT',
    ember: 'R',
    quota: 1500,
    seconds: 120,
    twist: 'EMBER TRIPLE',
    twistText: 'The Captain charts by starlight: words with the ember letter R score TRIPLE this chapter.',
    blurb: '"Chart me a route through STARLIGHT, and mind the R — it is my north star."',
  },
  {
    id: 4,
    patron: 'The Duchess of Echoes',
    title: 'the Silent Court',
    ore: 'FIREWORKS',
    ember: 'E',
    quota: 1600,
    seconds: 120,
    twist: 'SILENT E',
    twistText: 'The Duchess bans the letter E from praise: words WITHOUT an E earn +15 bonus points.',
    blurb: '"E is the loudest letter in the court. Forge me words that never speak it."',
  },
  {
    id: 5,
    patron: 'Master Aldous',
    title: 'the Wordwright',
    ore: 'KINGFISHER',
    ember: 'I',
    quota: 3000,
    seconds: 75,
    twist: 'THE BLITZ',
    twistText: 'The master allows only 75 seconds — but every point this chapter counts DOUBLE.',
    blurb: '"Ten letters, seventy-five seconds, and my whole reputation. Show me, apprentice."',
  },
];

/** The market between chapters. Coins buy runes that last the rest of the campaign. */
export const SHOP = [
  {
    id: 'wildcard',
    name: 'Wildcard Tile',
    price: 40,
    text: 'Once per chapter, forge a word needing one letter the ore lacks.',
    icon: '★',
  },
  {
    id: 'inkwell',
    name: 'Deep Inkwell',
    price: 30,
    text: '+6 ink at the start of every chapter from now on.',
    icon: '◆',
  },
  {
    id: 'charm',
    name: 'Ember Charm',
    price: 50,
    text: 'Ember-letter words score ×3 instead of ×2 (×4 on Captain Brine’s chapter).',
    icon: '♥',
  },
  {
    id: 'hourglass',
    name: 'Brass Hourglass',
    price: 45,
    text: '+30 seconds on every chapter’s clock from now on.',
    icon: '◷',
  },
  {
    id: 'oil',
    name: 'Chain Oil',
    price: 35,
    text: 'Once per chapter, a broken chain is saved instead of snapping.',
    icon: '⬢',
  },
];

/** Grades for a finished chapter, by points as a share of its quota. */
export function gradeFor(points, quota) {
  const ratio = points / quota;
  if (ratio >= 1.5) return 'S';
  if (ratio >= 1.2) return 'A';
  if (ratio >= 1.0) return 'B';
  return 'C';
}

/** Best score for the whole game, saved between visits. */
export const BEST_KEY = 'wordwright-forge-best';
