// Logic tests for the forge, run in Node: `node tests/engine.test.mjs`
// Exit 1 on any failure; prints the per-chapter reachability table the quotas rest on.
import {
  buildableWords, buyRune, canBuild, campaignOver, createCampaign, endChapter,
  forgeWord, letterCounts, scoreWord, startChapter, tickChapter,
} from '../game/src/engine.js';
import { BASE_POINTS, CHAPTERS, gradeFor } from '../game/src/config.js';
import { isWord } from '../game/src/words.js';

let failures = 0;
function check(name, cond) {
  if (!cond) {
    failures += 1;
    console.error(`FAIL: ${name}`);
  } else {
    console.log(`ok: ${name}`);
  }
}

// --- dictionary + building ---
check('LANTERN is a word', isWord('LANTERN'));
check('lowercase accepted', isWord('lantern'));
check('nonsense rejected', !isWord('ZZQX'));
check('2-letter word rejected', !isWord('AT'));
check('can build LEARN from LANTERN', canBuild('LEARN', 'LANTERN', false).ok);
check('cannot build TALENT from LANTERN (needs 2 T)', !canBuild('TALENT', 'LANTERN', false).ok);
check('cannot build BANANA from LANTERN', !canBuild('BANANA', 'LANTERN', false).ok);
check('wildcard forgives one missing letter', canBuild('LANTERNS', 'LANTERN', true).ok);
check('wildcard letter named', canBuild('LANTERNS', 'LANTERN', true).wildcardLetter === 'S');
check('wildcard does not forgive two missing', !canBuild('LANTERNSX', 'LANTERN', true).ok);
check('letterCounts counts doubles', letterCounts('LANTERN').N === 2);

// --- scoring ---
const dummy = { runes: {}, chain: 1 };
check('3-letter base 10', scoreWord('NET', CHAPTERS[0], dummy) === 10);
check('ember doubles', scoreWord('LANE', CHAPTERS[0], dummy) === 40); // 20 x2 (has A)
check('no ember, no double', scoreWord('LENT', CHAPTERS[0], dummy) === 20);
check('chain x3 multiplies', scoreWord('LENT', CHAPTERS[0], { runes: {}, chain: 3 }) === 60);
check('chain caps at x5', scoreWord('LENT', CHAPTERS[0], { runes: {}, chain: 9 }) === 100);
check('chapter 3 ember triples', scoreWord('TRAIL', CHAPTERS[2], dummy) === 105); // 35 x3 (has R)
check('chapter 4 no-E bonus', scoreWord('LIGHT', CHAPTERS[3], dummy) === 50); // 35+15, no E
check('chapter 4 with E gets ember x2, no +15', scoreWord('FIRES', CHAPTERS[3], dummy) === 70);
check('Ember Charm adds one to the multiplier', scoreWord('LANE', CHAPTERS[0], { runes: { charm: true }, chain: 1 }) === 60);

// --- a full chapter ---
const camp = createCampaign();
startChapter(camp, 0);
let r = forgeWord(camp, 'learn');
check('LEARN forges', r.ok && r.points > 0);
check('ink drops by 1 on success', camp.chapter.ink === 11);
check('coins mint', camp.coins > 0);
check('chain starts at 1', camp.chapter.chain === 1);
r = forgeWord(camp, 'LEARN');
check('duplicate rejected', !r.ok);
check('duplicate costs double ink', camp.chapter.ink === 9);
check('chain snaps on a miss', camp.chapter.chain === 0);
r = forgeWord(camp, 'NEAR');
check('NEAR forges after a miss', r.ok);
check('chain restarts at 1', camp.chapter.chain === 1);
r = forgeWord(camp, 'RANT');
check('RANT shares R with NEAR, chain 2', r.ok && camp.chapter.chain === 2);
check('chain x2 + ember x2 applied', r.points === 80); // 20 base x2 chain x2 ember (A)
r = forgeWord(camp, 'ZZZ');
check('nonsense rejected', !r.ok);
check('nonsense costs double ink', camp.chapter.ink === 5);
r = forgeWord(camp, 'BANANA');
check('unbuildable rejected', !r.ok);

// --- chapter 2 minimum length ---
const camp2 = createCampaign();
startChapter(camp2, 1);
r = forgeWord(camp2, 'OWE');
check('chapter 2 rejects 3-letter words', !r.ok);
r = forgeWord(camp2, 'WORK');
check('chapter 2 accepts 4-letter words', r.ok);

// --- ink out ends the chapter ---
const camp3 = createCampaign();
startChapter(camp3, 0);
camp3.chapter.ink = 1;
forgeWord(camp3, 'LEARN');
check('ink 0 ends chapter', camp3.chapter.done === true);
check('chapter graded', typeof camp3.grades[0] === 'string');

// --- timer ends the chapter ---
const camp4 = createCampaign();
startChapter(camp4, 0);
camp4.chapter.secondsLeft = 1;
tickChapter(camp4);
check('timer 0 ends chapter', camp4.chapter.done === true);

// --- shop ---
const camp5 = createCampaign();
camp5.coins = 100;
check('buy wildcard', buyRune(camp5, 'wildcard') === true);
check('coins deducted', camp5.coins === 60);
check('cannot buy twice', buyRune(camp5, 'wildcard') === false);
check('can afford charm at 60', buyRune(camp5, 'charm') === true);
check('coins after charm', camp5.coins === 10);
check('cannot afford inkwell at 10', buyRune(camp5, 'inkwell') === false);

// --- grades ---
check('grade S at 1.5x', gradeFor(180, 120) === 'S');
check('grade A at 1.2x', gradeFor(144, 120) === 'A');
check('grade B at quota', gradeFor(120, 120) === 'B');
check('grade C below quota', gradeFor(60, 120) === 'C');

// --- campaign flow ---
const camp6 = createCampaign();
for (let i = 0; i < 5; i += 1) {
  startChapter(camp6, i);
  endChapter(camp6);
}
check('campaign over after chapter 5', campaignOver(camp6));
check('five grades recorded', camp6.grades.length === 5);

// --- quota reachability: greedy best play per chapter (no runes) ---
console.log('\n--- reachability (greedy: longest words first, ember-aware) ---');
for (const chapter of CHAPTERS) {
  const words = buildableWords(chapter.ore, chapter.id === 2 ? 4 : 3)
    .sort((a, b) => (BASE_POINTS[b.length] || 0) - (BASE_POINTS[a.length] || 0));
  // Greedy forge in descending value order, chaining when possible.
  const sim = createCampaign();
  startChapter(sim, chapter.id - 1);
  let forged = 0;
  for (const w of words) {
    if (sim.chapter.done) break;
    const res = forgeWord(sim, w);
    if (res.ok) forged += 1;
  }
  const max = sim.chapter.points;
  const ratio = (max / chapter.quota).toFixed(2);
  console.log(`Ch${chapter.id} ${chapter.ore}: ${words.length} buildable words, greedy forged ${forged}, max ~${max} pts vs quota ${chapter.quota} (x${ratio})`);
  check(`Ch${chapter.id} quota reachable (max >= 1.5x quota)`, max >= chapter.quota * 1.5);
}

if (failures > 0) {
  console.error(`\n${failures} FAILURE(S)`);
  process.exit(1);
}
console.log('\nAll logic tests passed.');
