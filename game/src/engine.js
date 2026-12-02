// The forge's rules as pure logic: no DOM, no timers, no sound. The browser loop and the
// screenshot stager both drive this one state machine, and the unit tests run it in Node.
//
// A chapter: forge words from the ore. Every guess costs ink; a wrong guess costs double.
// A valid word scores by length, doubled (tripled on chapter 3, or with the Ember Charm)
// when it holds the ember letter, times the chain multiplier for consecutive words that
// share a letter with the word before them. Coins mint live from points and buy runes
// in the market between chapters.
import {
  BASE_POINTS, CHAIN_CAP, CHAPTERS, COINS_PER_POINT, INK_COST_GUESS, INK_COST_WRONG,
  INK_PER_CHAPTER, SECONDS_PER_CHAPTER, SHOP, gradeFor,
} from './config.js';
import { isWord, WORDS } from './words.js';

/** Count each letter of a word: { A: 2, ... }. */
export function letterCounts(word) {
  const counts = {};
  for (const ch of String(word).toUpperCase()) counts[ch] = (counts[ch] || 0) + 1;
  return counts;
}

/**
 * Can `word` be built from `ore`? Each ore letter may be used at most as often as it
 * appears in the ore. When `wildcard` is true, one missing letter is forgiven (the
 * Wildcard Tile rune) and the caller learns which letter it covered.
 */
export function canBuild(word, ore, wildcard) {
  const have = letterCounts(ore);
  const need = letterCounts(word);
  let missing = null;
  for (const ch of Object.keys(need)) {
    const short = need[ch] - (have[ch] || 0);
    if (short > 0) {
      if (wildcard && missing === null && short === 1) {
        missing = ch;
        continue;
      }
      return { ok: false, wildcardLetter: null };
    }
  }
  return { ok: true, wildcardLetter: missing };
}

/** Points for one forged word, before the chapter-blitz doubling. */
export function scoreWord(word, chapter, state) {
  const w = word.toUpperCase();
  let points = BASE_POINTS[w.length] || 0;
  const emberMult = chapter.id === 3 ? 3 : 2;
  const ember = state.runes.charm ? emberMult + 1 : emberMult;
  if (w.includes(chapter.ember)) points *= ember;
  if (chapter.id === 4 && !w.includes('E')) points += 15;
  const chain = Math.max(1, Math.min(state.chain, CHAIN_CAP));
  points *= chain;
  return points;
}

/** Seconds left on this chapter's clock, with the Hourglass rune. */
export function chapterSeconds(chapter, runes) {
  return chapter.seconds + (runes.hourglass ? 30 : 0);
}

/** Ink a chapter starts with, with the Deep Inkwell rune. */
export function chapterInk(runes) {
  return INK_PER_CHAPTER + (runes.inkwell ? 6 : 0);
}

/** A fresh campaign: five patrons, no coins, no runes, best word still unforged. */
export function createCampaign() {
  return {
    chapterIndex: 0,
    score: 0,
    coins: 0,
    runes: { wildcard: false, inkwell: false, charm: false, hourglass: false, oil: false },
    grades: [],
    wordsForged: 0,
    bestWord: null,
    bestWordPoints: 0,
    chapter: null,
    over: false,
  };
}

/** Start (or restart) a chapter inside the campaign. */
export function startChapter(campaign, index) {
  const chapter = CHAPTERS[index];
  campaign.chapterIndex = index;
  campaign.chapter = {
    chapter,
    points: 0,
    ink: chapterInk(campaign.runes),
    secondsLeft: chapterSeconds(chapter, campaign.runes),
    forged: [],
    forgedSet: new Set(),
    chain: 0,
    lastWord: null,
    wildcardUsed: false,
    oilUsed: false,
    feedback: '',
    feedbackKind: '',
    done: false,
    passed: false,
  };
  return campaign.chapter;
}

function shareLetter(a, b) {
  for (const ch of a) if (b.includes(ch)) return true;
  return false;
}

/**
 * Forge one guess. Returns { ok, reason, points } and mutates the chapter:
 * - too short / not in the dictionary / not buildable from the ore / already forged:
 *   ink -2, chain snaps (unless Chain Oil saves it), feedback explains why.
 * - valid: ink -1, chain grows when the word shares a letter with the last forged word,
 *   points and coins mint, feedback celebrates the forge.
 */
export function forgeWord(campaign, rawGuess) {
  const ch = campaign.chapter;
  const guess = String(rawGuess || '').trim().toUpperCase();
  const fail = (reason) => {
    ch.ink = Math.max(0, ch.ink - INK_COST_WRONG);
    if (ch.chain > 0 && !ch.oilUsed && campaign.runes.oil) {
      ch.oilUsed = true;
      ch.feedback = `${reason} — Chain Oil saved your chain!`;
    } else {
      ch.chain = 0;
      ch.feedback = reason;
    }
    ch.feedbackKind = 'bad';
    ch.lastWord = null;
    if (ch.ink <= 0) endChapter(campaign);
    return { ok: false, reason, points: 0 };
  };
  if (ch.done) return { ok: false, reason: 'Chapter is over.', points: 0 };
  if (guess.length < 3) return fail('Too short — forge words of 3 letters or more.');
  if (ch.forgedSet.has(guess)) return fail(`“${guess}” is already forged this chapter.`);
  if (!isWord(guess)) return fail(`“${guess}” is not in the forge’s dictionary.`);
  const built = canBuild(guess, ch.chapter.ore, campaign.runes.wildcard && !ch.wildcardUsed);
  if (!built.ok) return fail(`“${guess}” cannot be built from ${ch.chapter.ore}.`);
  if (ch.chapter.id === 2 && guess.length < 4) {
    return fail('Madame Vex scoffs: only words of 4+ letters score here.');
  }

  // The forge accepts it.
  ch.ink = Math.max(0, ch.ink - INK_COST_GUESS);
  if (built.wildcardLetter) ch.wildcardUsed = true;
  const linked = ch.lastWord !== null && shareLetter(ch.lastWord, guess);
  ch.chain = linked ? ch.chain + 1 : 1;
  let points = scoreWord(guess, ch.chapter, { runes: campaign.runes, chain: ch.chain });
  if (ch.chapter.id === 5) points *= 2;
  ch.points += points;
  campaign.score += points;
  const coins = Math.max(1, Math.floor(points * COINS_PER_POINT));
  campaign.coins += coins;
  ch.forged.push({ word: guess, points, coins, ember: guess.includes(ch.chapter.ember) });
  ch.forgedSet.add(guess);
  campaign.wordsForged += 1;
  if (points > campaign.bestWordPoints) {
    campaign.bestWordPoints = points;
    campaign.bestWord = guess;
  }
  const mult = Math.max(1, Math.min(ch.chain, CHAIN_CAP));
  ch.feedback = `+${points} — “${guess}” forged!${guess.includes(ch.chapter.ember) ? ' Ember letter!' : ''}${mult > 1 ? ` Chain ×${mult}!` : ''} +${coins} coins.`;
  ch.feedbackKind = 'good';
  ch.lastWord = guess;
  if (ch.ink <= 0) endChapter(campaign);
  return { ok: true, reason: '', points };
}

/** One second of the chapter clock. */
export function tickChapter(campaign) {
  const ch = campaign.chapter;
  if (!ch || ch.done) return;
  ch.secondsLeft -= 1;
  if (ch.secondsLeft <= 0) {
    ch.secondsLeft = 0;
    ch.feedback = 'Time! The forge cools.';
    ch.feedbackKind = 'bad';
    endChapter(campaign);
  }
}

/** Close a chapter: grade it, record the grade, mark pass/fail against the quota. */
export function endChapter(campaign) {
  const ch = campaign.chapter;
  if (!ch || ch.done) return;
  ch.done = true;
  ch.passed = ch.points >= ch.chapter.quota;
  campaign.grades[ch.chapter.id - 1] = gradeFor(ch.points, ch.chapter.quota);
}

/** Buy a rune in the market. Returns false when unaffordable or already owned. */
export function buyRune(campaign, id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item || campaign.runes[id] || campaign.coins < item.price) return false;
  campaign.coins -= item.price;
  campaign.runes[id] = true;
  return true;
}

/** True when the campaign's last chapter is done: the podium awaits. */
export function campaignOver(campaign) {
  return campaign.chapterIndex >= CHAPTERS.length - 1 && campaign.chapter && campaign.chapter.done;
}

/** Every word the dictionary can build from an ore, for quota tuning and tests. */
export function buildableWords(ore, minLen) {
  return [...new Set(WORDS)].filter((w) => w.length >= (minLen || 3) && canBuild(w, ore, false).ok);
}

export { CHAPTERS, SHOP, gradeFor };
