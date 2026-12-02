// The screenshot scenes behind ?shot=cover|howto|shop|finale. Each one plays the real
// rules forward from a fresh campaign with a simple autopilot — forge the best word that
// keeps the chain alive — so every frame is what a real game looks like, and the same
// seed always gives the same frame. No scene is a menu: the cover is mid-action.
import { BASE_POINTS } from './config.js';
import {
  buildableWords, buyRune, campaignOver, createCampaign, endChapter, forgeWord,
  scoreWord, startChapter,
} from './engine.js';

/**
 * Forge words until the chapter reaches `targetPoints` (or ink runs low). At each step
 * the pilot picks the highest-value word that shares a letter with the last forged word,
 * so the chain climbs the way a good player climbs it.
 */
function autoForge(campaign, targetPoints) {
  const chapter = campaign.chapter;
  const pool = buildableWords(chapter.chapter.ore, chapter.chapter.id === 2 ? 4 : 3);
  const remaining = new Set(pool);
  while (!chapter.done && chapter.points < targetPoints && chapter.ink > 2 && remaining.size > 0) {
    let best = null;
    let bestValue = -1;
    for (const word of remaining) {
      const linked = chapter.lastWord !== null
        && [...chapter.lastWord].some((ch) => word.includes(ch));
      const value = (BASE_POINTS[word.length] || 0) * (linked ? 2 : 1)
        + (word.includes(chapter.chapter.ember) ? 25 : 0);
      if (value > bestValue) {
        bestValue = value;
        best = word;
      }
    }
    if (!best) break;
    remaining.delete(best);
    const res = forgeWord(campaign, best);
    if (!res.ok) break;
  }
}

/** Play one whole chapter with the autopilot, then close it. A good run clears the quota
 *  with room: the pilot aims for 1.35x quota, so the grades read A and B, not bare passes. */
function autoChapter(campaign, index) {
  startChapter(campaign, index);
  autoForge(campaign, campaign.chapter.chapter.quota * 1.35);
  if (!campaign.chapter.done) endChapter(campaign);
}

/**
 * Set `campaign` to the named scene and return which screen to show:
 * 'board' (the game itself), 'title', 'shop' or 'finale'.
 */
export function stageShot(name, campaign) {
  if (name === 'howto') {
    startChapter(campaign, 0);
    return 'title';
  }
  if (name === 'shop') {
    autoChapter(campaign, 0);
    autoChapter(campaign, 1);
    // Spend some of the earned coins, so the market shows a bought rune too.
    buyRune(campaign, 'inkwell');
    return 'shop';
  }
  if (name === 'finale') {
    for (let index = 0; index < 5; index += 1) autoChapter(campaign, index);
    return 'finale';
  }
  // Cover: chapter 3, mid-action — a four-word chain (TRAIL, LIGHT, STAIR, TRIAL),
  // quota three-fifths met, chain burning at x4, ink half spent, 47 seconds left.
  startChapter(campaign, 2);
  for (const word of ['TRAIL', 'LIGHT', 'STAIR', 'TRIAL']) forgeWord(campaign, word);
  autoForge(campaign, campaign.chapter.chapter.quota * 0.6);
  campaign.chapter.secondsLeft = 47;
  return 'board';
}
