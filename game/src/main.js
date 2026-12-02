// Boot and the one loop: the forge is DOM, so the loop is a one-second clock tick plus
// event handlers. The game moves between title, play, paused, result, shop and finale.
//
// ?shot=cover|howto|shop|finale (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CHAPTERS } from './config.js';
import {
  buyRune, campaignOver, createCampaign, endChapter, forgeWord, startChapter,
  tickChapter,
} from './engine.js';
import { createInput } from './input.js';
import { renderBoard, renderFinale, renderResult, renderShop, showScreen } from './render.js';
import { stageShot } from './shots.js';
import { sound } from './sound.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const status = document.getElementById('status');
const campaign = createCampaign();
let screen = 'title';
let paused = false;

function announce(message) {
  status.textContent = message;
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function paint() {
  renderBoard(campaign, input.value());
}

function startCampaign() {
  const fresh = createCampaign();
  Object.assign(campaign, fresh);
  startChapter(campaign, 0);
  campaign.chapter.feedback = 'Forge a word from LANTERN to begin.';
  campaign.chapter.feedbackKind = 'neutral';
  screen = 'play';
  showScreen(null);
  paint();
  input.focus();
  announce('Playing chapter 1. Forge words from LANTERN.');
}

function openChapterResult() {
  const ch = campaign.chapter;
  screen = 'result';
  renderResult(campaign);
  showScreen('result');
  if (ch.passed) sound.quota();
  announce(ch.passed
    ? `Chapter ${ch.chapter.id} complete. ${ch.points} points.`
    : `Chapter ${ch.chapter.id} over. Quota missed.`);
}

function openShop() {
  const ch = campaign.chapter;
  screen = 'shop';
  renderShop(
    campaign,
    `Chapter ${ch.chapter.id} — ${ch.chapter.patron} is pleased. ${ch.points} points, ${ch.forged.length} words forged. Spend your coins before the next patron calls.`,
  );
  showScreen('shop');
  announce('The market is open. Buy runes with your coins.');
}

function openFinale() {
  screen = 'finale';
  renderFinale(campaign);
  showScreen('finale');
  const best = readBest();
  if (campaign.score > best) saveBest(campaign.score);
  announce(`Campaign complete. Total score ${campaign.score}.`);
}

function afterChapter() {
  if (campaignOver(campaign) && campaign.chapter.passed) {
    openFinale();
    return;
  }
  openChapterResult();
}

function onForge(raw) {
  if (screen !== 'play' || paused) return;
  const before = campaign.chapter.points;
  const res = forgeWord(campaign, raw);
  if (res.ok) {
    sound.forge();
    if (campaign.chapter.points >= campaign.chapter.chapter.quota && before < campaign.chapter.chapter.quota) {
      sound.quota();
    }
  } else {
    sound.miss();
  }
  paint();
  if (campaign.chapter.done) afterChapter();
}

const input = createInput({
  onForge,
  onType: () => paint(),
  onClear: () => paint(),
  onHelp: () => {
    if (screen === 'play') {
      paused = true;
      screen = 'paused';
      showScreen('pause');
    }
  },
  onPause: () => {
    if (screen === 'play' && !paused) {
      paused = true;
      screen = 'paused';
      showScreen('pause');
      announce('Paused.');
    } else if (screen === 'paused') {
      paused = false;
      screen = 'play';
      showScreen(null);
      announce('Playing.');
    }
  },
});

document.getElementById('startBtn').addEventListener('click', () => {
  sound.click();
  startCampaign();
});
document.getElementById('againBtn').addEventListener('click', () => {
  sound.click();
  startCampaign();
});
document.getElementById('resumeBtn').addEventListener('click', () => {
  paused = false;
  screen = 'play';
  showScreen(null);
  input.focus();
});
document.getElementById('resultContinueBtn').addEventListener('click', () => {
  sound.click();
  const ch = campaign.chapter;
  if (!ch.passed) {
    // A failed chapter is tried again: coins and runes are kept, the grade is wiped.
    campaign.grades[ch.chapter.id - 1] = undefined;
    startChapter(campaign, ch.chapter.id - 1);
    campaign.chapter.feedback = `Another try at ${ch.chapter.ore} — the forge remembers nothing.`;
    campaign.chapter.feedbackKind = 'neutral';
    screen = 'play';
    showScreen(null);
    paint();
    input.focus();
    return;
  }
  if (campaign.chapterIndex >= CHAPTERS.length - 1) {
    openFinale();
    return;
  }
  openShop();
});
document.getElementById('nextChapterBtn').addEventListener('click', () => {
  sound.click();
  startChapter(campaign, campaign.chapterIndex + 1);
  campaign.chapter.feedback = `Chapter ${campaign.chapter.chapter.id}: forge from ${campaign.chapter.chapter.ore}.`;
  campaign.chapter.feedbackKind = 'neutral';
  screen = 'play';
  showScreen(null);
  paint();
  input.focus();
});
document.getElementById('shopItems').addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-rune]');
  if (!btn || btn.disabled) return;
  if (buyRune(campaign, btn.dataset.rune)) {
    sound.coin();
    renderShop(campaign, document.getElementById('shopSummary').textContent);
    paint();
  }
});

// The chapter clock: one second at a time, only while playing and visible.
window.setInterval(() => {
  if (screen !== 'play' || paused || document.hidden) return;
  tickChapter(campaign);
  paint();
  if (campaign.chapter.done) afterChapter();
}, 1000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play') {
    paused = true;
    screen = 'paused';
    showScreen('pause');
  }
});

function runShot(name) {
  const scene = stageShot(name, campaign);
  if (scene === 'title') {
    startChapter(campaign, 0);
    renderBoard(campaign, '');
    showScreen('title');
  } else if (scene === 'shop') {
    renderBoard(campaign, '');
    renderShop(campaign, `Chapter 2 — Madame Vex is pleased. ${campaign.chapter.points} points, ${campaign.chapter.forged.length} words forged. Spend your coins before the next patron calls.`);
    showScreen('shop');
  } else if (scene === 'finale') {
    renderBoard(campaign, '');
    renderFinale(campaign);
    showScreen('finale');
  } else {
    renderBoard(campaign, '');
    showScreen(null);
  }
  let painted = 0;
  function paintFrame() {
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintFrame);
}

function runGame() {
  startChapter(campaign, 0);
  renderBoard(campaign, '');
  showScreen('title');
  announce('Wordwright’s Forge. Press Light the Forge to start.');
}

if (shot) runShot(shot);
else runGame();
