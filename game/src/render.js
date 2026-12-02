// Paints the campaign state into the page's DOM: tiles, meters, forged words, roster,
// runes, and the overlays. The renderer never changes the rules — it only shows them.
import { CHAPTERS, SHOP, gradeFor } from './config.js';

const $ = (id) => document.getElementById(id);

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Ore tiles, with the ember letter glowing and used letters dimmed. */
function renderTiles(chapter, guess) {
  const box = $('oreTiles');
  box.innerHTML = '';
  const counts = {};
  for (const ch of guess.toUpperCase()) counts[ch] = (counts[ch] || 0) + 1;
  const used = {};
  for (const letter of chapter.chapter.ore) {
    const el = document.createElement('div');
    el.className = 'tile' + (letter === chapter.chapter.ember ? ' ember' : '');
    el.textContent = letter;
    el.dataset.letter = letter;
    const already = (used[letter] || 0) < (counts[letter] || 0);
    if (already) el.classList.add('used');
    used[letter] = (used[letter] || 0) + 1;
    if (letter === chapter.chapter.ember) {
      const tag = document.createElement('span');
      tag.className = 'ember-tag';
      tag.textContent = 'EMBER';
      el.appendChild(tag);
    }
    box.appendChild(el);
  }
}

function renderMeters(campaign) {
  const ch = campaign.chapter;
  $('scoreVal').textContent = campaign.score;
  $('coinsVal').textContent = campaign.coins;
  $('timerPill').textContent = `⏱ ${fmtTime(ch.secondsLeft)}`;
  $('timerPill').style.color = ch.secondsLeft <= 15 ? '#ff8a7a' : '';
  $('quotaVal').textContent = `${ch.points} / ${ch.chapter.quota}`;
  $('quotaFill').style.width = `${Math.min(100, (ch.points / ch.chapter.quota) * 100)}%`;
  $('quotaNote').textContent = ch.points >= ch.chapter.quota
    ? 'Quota met — the patron smiles. Keep forging for a better grade!'
    : `${ch.chapter.quota - ch.points} more points to please ${ch.chapter.patron}.`;
  $('inkVal').textContent = ch.ink;
  $('inkFill').style.width = `${(ch.ink / 18) * 100}%`;
  $('chainVal').textContent = `×${Math.max(1, Math.min(ch.chain, 5))}`;
  $('chainFill').style.width = `${(Math.min(ch.chain, 5) / 5) * 100}%`;
  $('wordsVal').textContent = ch.forged.length;
  $('wordsFill').style.width = `${Math.min(100, (ch.forged.length / 12) * 100)}%`;
}

function renderForged(campaign) {
  const ch = campaign.chapter;
  const list = $('forgedList');
  list.innerHTML = '';
  if (ch.forged.length === 0) {
    const note = document.createElement('div');
    note.className = 'empty-note';
    note.textContent = 'No words forged yet — the anvil waits.';
    list.appendChild(note);
    $('forgedCount').textContent = '';
    return;
  }
  $('forgedCount').textContent = `(${ch.forged.length})`;
  for (const entry of [...ch.forged].reverse()) {
    const chip = document.createElement('span');
    chip.className = 'chip' + (entry.ember ? ' ember-chip' : '');
    chip.textContent = entry.word;
    const pts = document.createElement('small');
    pts.textContent = `+${entry.points}`;
    chip.appendChild(pts);
    list.appendChild(chip);
  }
}

function renderRoster(campaign) {
  const list = $('chapterList');
  list.innerHTML = '';
  CHAPTERS.forEach((chapter, index) => {
    const li = document.createElement('li');
    if (index === campaign.chapterIndex) li.classList.add('current');
    if (campaign.grades[index]) li.classList.add('done');
    const grade = document.createElement('span');
    grade.className = 'grade';
    grade.textContent = campaign.grades[index] || (index + 1);
    const name = document.createElement('span');
    name.className = 'ch-name';
    name.textContent = `${chapter.patron}, ${chapter.title}`;
    const ore = document.createElement('span');
    ore.className = 'ch-ore';
    ore.textContent = chapter.ore;
    li.append(grade, name, ore);
    list.appendChild(li);
  });
}

function renderRunes(campaign) {
  const box = $('runeList');
  box.innerHTML = '';
  const owned = SHOP.filter((item) => campaign.runes[item.id]);
  if (owned.length === 0) {
    const note = document.createElement('span');
    note.className = 'muted';
    note.textContent = 'No runes yet — buy them in the market between chapters.';
    box.appendChild(note);
    return;
  }
  for (const item of owned) {
    const tag = document.createElement('span');
    tag.className = 'rune-tag';
    tag.textContent = `${item.icon} ${item.name}`;
    box.appendChild(tag);
  }
}

function renderBest(campaign) {
  $('bestWord').innerHTML = campaign.bestWord
    ? `${campaign.bestWord}<small>worth ${campaign.bestWordPoints} points</small>`
    : '—';
}

/** The whole board for the current chapter. `guess` is the text in the input. */
export function renderBoard(campaign, guess) {
  const ch = campaign.chapter;
  $('chapterLabel').textContent = `Chapter ${ch.chapter.id} — ${ch.chapter.patron}`;
  $('twistLabel').textContent = ch.chapter.twist;
  $('patronName').textContent = ch.chapter.patron;
  $('patronTitle').textContent = ch.chapter.title;
  $('patronBlurb').textContent = ch.chapter.blurb;
  $('twistText').textContent = ch.chapter.twistText;
  $('patronFace').textContent = ['✉', '❓', '⚓', '👑', '⚒'][ch.chapter.id - 1];
  renderTiles(ch, guess);
  renderMeters(campaign);
  renderForged(campaign);
  renderRoster(campaign);
  renderRunes(campaign);
  renderBest(campaign);
  const feedback = $('feedback');
  feedback.textContent = ch.feedback || '';
  feedback.className = ch.feedbackKind || 'neutral';
}

/** The market overlay, after a chapter ends. */
export function renderShop(campaign, summary) {
  $('shopSummary').textContent = summary;
  $('shopCoins').textContent = `◉ ${campaign.coins} coins`;
  const box = $('shopItems');
  box.innerHTML = '';
  for (const item of SHOP) {
    const owned = campaign.runes[item.id];
    const afford = campaign.coins >= item.price;
    const row = document.createElement('div');
    row.className = 'shop-item' + (owned ? ' owned' : '');
    const icon = document.createElement('span');
    icon.className = 'rune-icon';
    icon.textContent = item.icon;
    const body = document.createElement('div');
    body.className = 'rune-body';
    const name = document.createElement('div');
    name.className = 'rune-name';
    name.textContent = item.name;
    const text = document.createElement('div');
    text.className = 'rune-text';
    text.textContent = item.text;
    body.append(name, text);
    let action;
    if (owned) {
      action = document.createElement('span');
      action.className = 'owned-tag';
      action.textContent = '✓ OWNED';
    } else {
      const buy = document.createElement('button');
      buy.className = 'buy-btn';
      buy.dataset.rune = item.id;
      buy.textContent = `◉ ${item.price} — BUY`;
      buy.disabled = !afford;
      action = buy;
    }
    row.append(icon, body, action);
    box.appendChild(row);
  }
}

/** The chapter-result overlay. */
export function renderResult(campaign) {
  const ch = campaign.chapter;
  const grade = gradeFor(ch.points, ch.chapter.quota);
  $('resultKicker').textContent = `CHAPTER ${ch.chapter.id} COMPLETE — ${ch.chapter.patron.toUpperCase()}`;
  $('resultTitle').textContent = ch.passed
    ? `${ch.chapter.patron} is pleased.`
    : `${ch.chapter.patron} leaves unimpressed…`;
  $('resultGrade').textContent = grade;
  $('resultGrade').style.background = grade === 'S'
    ? 'radial-gradient(circle at 35% 35%, #fff6c8, #ffd24d 70%)'
    : 'radial-gradient(circle at 35% 35%, #ffe9a8, #ff9a2e 70%)';
  $('resultDetail').textContent = ch.passed
    ? `${ch.points} points against a quota of ${ch.chapter.quota} — ${ch.forged.length} words forged, best “${campaign.bestWord || '—'}”.`
    : `${ch.points} points against a quota of ${ch.chapter.quota} — the quota was missed. The forge keeps your coins and runes; try the chapter again.`;
  $('resultContinueBtn').textContent = ch.passed ? 'TO THE MARKET →' : 'TRY AGAIN ↺';
}

/** The final podium overlay. */
export function renderFinale(campaign) {
  $('finaleSummary').textContent = `Five patrons, five ore words — ${campaign.wordsForged} words forged in all.`;
  const podium = $('podium');
  podium.innerHTML = '';
  CHAPTERS.forEach((chapter, index) => {
    const row = document.createElement('div');
    row.className = 'podium-row';
    const grade = document.createElement('span');
    grade.className = 'p-grade' + (['C'].includes(campaign.grades[index]) ? ' low' : '');
    grade.textContent = campaign.grades[index] || '–';
    const name = document.createElement('div');
    name.className = 'p-name';
    name.innerHTML = '';
    name.textContent = `${chapter.patron}, ${chapter.title}`;
    const sub = document.createElement('small');
    sub.textContent = `ore ${chapter.ore} · ${chapter.twist}`;
    name.appendChild(sub);
    const pts = document.createElement('span');
    pts.className = 'p-pts';
    pts.textContent = campaign.grades[index] ? `Grade ${campaign.grades[index]}` : '';
    row.append(grade, name, pts);
    podium.appendChild(row);
  });
  $('finaleStats').innerHTML = '';
  const stats = [
    ['TOTAL SCORE', campaign.score],
    ['WORDS FORGED', campaign.wordsForged],
    ['BEST WORD', campaign.bestWord || '—'],
    ['COINS LEFT', campaign.coins],
  ];
  for (const [label, value] of stats) {
    const div = document.createElement('div');
    div.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = String(value);
    div.append(document.createTextNode(`${label} `), b);
    $('finaleStats').appendChild(div);
  }
}

/** Show exactly one overlay (or none). */
export function showScreen(name) {
  for (const id of ['screen-title', 'screen-shop', 'screen-result', 'screen-finale', 'screen-pause']) {
    $(id).classList.toggle('hidden', id !== `screen-${name}`);
  }
  if (!name) {
    for (const id of ['screen-title', 'screen-shop', 'screen-result', 'screen-finale', 'screen-pause']) {
      $(id).classList.add('hidden');
    }
  }
}
