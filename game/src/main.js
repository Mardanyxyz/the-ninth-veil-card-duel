// The Ninth Veil — game shell: screen flow, input, reveal choreography.
// Engine (engine.js) owns the rules, AI (ai.js) owns Vesper's read,
// render.js draws state, audio.js synthesizes every cue. No network, no assets.

import { PASS_CARD, cardById } from './cards.js';
import { createDuel, resolveRound } from './engine.js';
import { DIFFICULTIES, chooseAiCard } from './ai.js';
import { cardHtml, cardBackHtml, duelistPanelHtml, trianglePanelHtml, scorePanelHtml, endSheetHtml } from './render.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotSeed = Number(params.get('seed') ?? 7);

const FOES = [
  { name: 'Sister Vesper', title: 'Keeper of the Ninth Veil' },
  { name: 'Mother Umbra', title: 'Keeper of the Eighth Veil' },
  { name: 'The Pale Abbess', title: 'Keeper of the Seventh Veil' },
  { name: 'Saint Nobody', title: 'Keeper of the Last Veil' },
];

const state = {
  screen: 'title', // title | duel | end
  difficulty: 'adept',
  veilsTorn: 0,
  duel: null,
  selectedId: null,
  selectedIndex: -1,
  reveal: null,
  busy: false,
};

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 480);
  $('stage').style.transform = `scale(${scale})`;
}
addEventListener('resize', fitStage);
fitStage();

function newDuel(seed) {
  const foe = FOES[Math.min(state.veilsTorn, FOES.length - 1)];
  const diff = DIFFICULTIES[state.difficulty];
  state.duel = createDuel({
    seed,
    foeName: foe.name,
    foeTitle: foe.title,
    foeLifeBonus: diff.foeLifeBonus + state.veilsTorn * 2,
  });
  state.selectedId = null;
  state.selectedIndex = -1;
  state.reveal = null;
  state.screen = 'duel';
  $('title-screen').classList.add('hidden');
  $('end-screen').classList.add('hidden');
  render();
}

function bannerForReveal(reveal) {
  const advLine = reveal.events[0] ?? '';
  const rest = reveal.events.slice(1, 2).join(' ');
  return `<span class="adv">${advLine}</span><br>${rest}`;
}

function render() {
  const duel = state.duel;
  $('triangle-panel').innerHTML = trianglePanelHtml();
  if (!duel) return;
  $('foe-panel').innerHTML = duelistPanelHtml(duel.foe, 'V');
  $('you-panel').innerHTML = duelistPanelHtml(duel.you, '✦');
  $('score-panel').innerHTML = scorePanelHtml(duel, DIFFICULTIES[state.difficulty].label, state.veilsTorn);
  $('round-badge').textContent = `ROUND ${Math.min(duel.round, 16)}`;
  $('foe-hand-label').textContent = `${duel.foe.name.toUpperCase()}'S HAND — ${duel.foe.hand.length} CARDS, FACE DOWN`;
  $('foe-hand').innerHTML = duel.foe.hand.map((_, i) => cardBackHtml(state.reveal !== null && i === 0)).join('');
  $('foe-deck').innerHTML = `DECK ${duel.foe.deck.length}<br>DISCARD ${duel.foe.discard.length}`;
  $('log').innerHTML = duel.log.slice(-7).reverse().map((line) => `<div>${line}</div>`).join('');

  // Arena: revealed pair, or the player's committed card facing a card back.
  const slotYou = $('slot-you');
  const slotFoe = $('slot-foe');
  if (state.reveal) {
    slotYou.innerHTML = cardHtml(state.reveal.youCard, { arena: true, powerBadge: state.reveal.youPower });
    slotFoe.innerHTML = cardHtml(state.reveal.foeCard, { arena: true, powerBadge: state.reveal.foePower });
    $('banner').innerHTML = bannerForReveal(state.reveal);
    $('versus').textContent = state.reveal.adv > 0 ? '◀ ✦' : state.reveal.adv < 0 ? '✦ ▶' : '✦';
  } else if (state.selectedId) {
    slotYou.innerHTML = cardHtml(cardById(state.selectedId), { arena: true });
    slotFoe.innerHTML = `<div class="slot-empty">VESPER HAS<br>COMMITTED<br>✦</div>`;
    const card = cardById(state.selectedId);
    $('banner').innerHTML = `<b>${card.name}</b> committed face-down. ${card.text}<br>Reveal when your read is ready.`;
    $('versus').textContent = '✦';
  } else {
    slotYou.innerHTML = '<div class="slot-empty">YOUR<br>COMMIT</div>';
    slotFoe.innerHTML = '<div class="slot-empty">VESPER\'S<br>COMMIT</div>';
    $('banner').textContent = 'Commit a card. Vesper commits in the same breath.';
    $('versus').textContent = '✦';
  }
  $('reveal-btn').disabled = !state.selectedId || state.busy || duel.phase === 'over';
  $('reveal-btn').textContent = state.selectedId ? 'REVEAL BOTH CARDS  ⏎' : 'COMMIT A CARD FIRST';

  // Your hand, plus Hold Breath always available at the end.
  const hand = [...duel.you.hand, PASS_CARD.id];
  $('your-hand').innerHTML = hand.map((id, i) => {
    const card = cardById(id);
    return cardHtml(card, {
      selected: state.selectedId === id && state.selectedIndex === i,
      affordable: card.cost <= duel.you.focus,
      keyHint: String(i + 1),
    });
  }).join('');
  document.querySelectorAll('#your-hand .card').forEach((el, i) => {
    el.addEventListener('click', () => selectCard(hand[i], i));
  });
}

function selectCard(id, index) {
  const duel = state.duel;
  if (!duel || state.busy || duel.phase === 'over' || state.screen !== 'duel') return;
  const card = cardById(id);
  if (card.cost > duel.you.focus) {
    $('banner').innerHTML = `Not enough Focus for <b>${card.name}</b> (cost ${card.cost}, you hold ${duel.you.focus}). Hold Breath or play cheaper.`;
    return;
  }
  state.selectedId = id;
  state.selectedIndex = index;
  state.reveal = null;
  sfx.select();
  render();
}

function floatNumber(text, color, x, y) {
  const el = document.createElement('div');
  el.className = 'float-num';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  $('stage').appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

function doReveal() {
  const duel = state.duel;
  if (!duel || !state.selectedId || state.busy) return;
  state.busy = true;
  const foeCardId = chooseAiCard(duel, duel.foe, duel.you, state.difficulty, duel.rng);
  const youLifeBefore = duel.you.life;
  const foeLifeBefore = duel.foe.life;
  const reveal = resolveRound(duel, state.selectedId, foeCardId);
  state.reveal = reveal;
  state.selectedId = null;
  state.selectedIndex = -1;
  sfx.flip();
  if (reveal.adv !== 0) setTimeout(() => sfx.advantage(), 180);
  if (duel.foe.life < foeLifeBefore) {
    setTimeout(() => sfx.hit(), 260);
    floatNumber(`−${foeLifeBefore - duel.foe.life}`, '#ff8a7a', 830, 150);
  }
  if (duel.you.life < youLifeBefore) {
    setTimeout(() => sfx.hit(), 340);
    floatNumber(`−${youLifeBefore - duel.you.life}`, '#ffd9d4', 360, 150);
  }
  if (reveal.youCard.suit === 'veil' || reveal.foeCard.suit === 'veil') setTimeout(() => sfx.shield(), 300);
  if (reveal.youCard.suit === 'rite' || reveal.foeCard.suit === 'rite') setTimeout(() => sfx.heal(), 300);
  if (reveal.youCard.suit === 'hex' || reveal.foeCard.suit === 'hex') setTimeout(() => sfx.hex(), 300);
  render();

  if (duel.phase === 'over') {
    setTimeout(() => showEnd(), shot ? 0 : 1100);
  } else {
    state.busy = false;
  }
}

function showEnd() {
  const duel = state.duel;
  state.screen = 'end';
  state.busy = false;
  const sheet = $('end-sheet');
  sheet.className = `sheet end-sheet ${duel.winner === 'you' ? 'win' : 'lose'}`;
  sheet.innerHTML = endSheetHtml(duel, state.veilsTorn);
  $('end-screen').classList.remove('hidden');
  if (duel.winner === 'you') sfx.win(); else if (duel.winner === 'foe') sfx.lose();
  $('again-btn').addEventListener('click', () => {
    if (duel.winner === 'you') state.veilsTorn += 1;
    newDuel((Date.now() % 100000) + state.veilsTorn * 131);
  });
  $('title-btn').addEventListener('click', showTitle);
}

function showTitle() {
  state.screen = 'title';
  $('end-screen').classList.add('hidden');
  $('title-screen').classList.remove('hidden');
  renderTitle();
}

function renderTitle() {
  $('difficulty-row').innerHTML = Object.entries(DIFFICULTIES).map(([key, d]) => `
    <button type="button" class="difficulty-btn${state.difficulty === key ? ' active' : ''}" data-diff="${key}">
      <span class="d-name">${d.label.toUpperCase()}</span>
      <div class="d-blurb">${d.blurb}</div>
    </button>`).join('');
  document.querySelectorAll('.difficulty-btn').forEach((el) => {
    el.addEventListener('click', () => { state.difficulty = el.dataset.diff; sfx.select(); renderTitle(); });
  });
  const fan = [
    { id: 'execution-bloom', x: -8, y: 150, rot: -13 },
    { id: 'bastion-of-salt', x: 108, y: 84, rot: -4 },
    { id: 'widows-arithmetic', x: 226, y: 58, rot: 5 },
    { id: 'mend-the-veil', x: 344, y: 112, rot: 14 },
  ];
  $('title-fan').innerHTML = fan.map((f) =>
    `<div style="position:absolute;left:${f.x}px;top:${f.y}px;transform:rotate(${f.rot}deg)">${cardHtml(cardById(f.id))}</div>`,
  ).join('');
}

// ---- controls ----
$('start-btn').addEventListener('click', () => newDuel(Date.now() % 100000));
$('reveal-btn').addEventListener('click', doReveal);
$('restart-btn').addEventListener('click', () => { if (state.screen !== 'title') newDuel(Date.now() % 100000); });
$('help-btn').addEventListener('click', () => $('help-screen').classList.remove('hidden'));
$('help-close').addEventListener('click', () => $('help-screen').classList.add('hidden'));
$('sound-btn').addEventListener('click', (e) => {
  e.target.textContent = sfx.toggleMute() ? '♪ SOUND OFF' : '♪ SOUND ON';
});

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'h') { $('help-screen').classList.toggle('hidden'); return; }
  if (key === 'm') { $('sound-btn').textContent = sfx.toggleMute() ? '♪ SOUND OFF' : '♪ SOUND ON'; return; }
  if (key === 'escape') { $('help-screen').classList.add('hidden'); return; }
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { newDuel(Date.now() % 100000); return; }
  if (state.screen === 'end' && key === 'enter') { $('again-btn')?.click(); return; }
  if (key === 'r' && state.screen === 'duel') { newDuel(Date.now() % 100000); return; }
  if (state.screen !== 'duel' || !state.duel) return;
  const hand = [...state.duel.you.hand, PASS_CARD.id];
  if (/^[1-9]$/.test(key)) {
    const i = Number(key) - 1;
    if (i < hand.length) selectCard(hand[i], i);
  } else if (key === 'arrowright' || key === 'arrowleft') {
    const dir = key === 'arrowright' ? 1 : -1;
    let i = state.selectedIndex < 0 ? 0 : (state.selectedIndex + dir + hand.length) % hand.length;
    for (let tries = 0; tries < hand.length; tries++) {
      if (cardById(hand[i]).cost <= state.duel.you.focus) break;
      i = (i + dir + hand.length) % hand.length;
    }
    selectCard(hand[i], i);
  } else if (key === 'enter' || key === ' ') {
    e.preventDefault();
    doReveal();
  }
});

// ---- deterministic screenshot states (?shot=title|reveal|victory|defeat) ----
// These run the real engine at a fixed seed; nothing is composited.
function shotState(kind) {
  if (kind === 'title') { renderTitle(); return; }
  newDuel(shotSeed);
  const duel = state.duel;
  if (kind === 'reveal') {
    duel.round = 7;
    duel.you.life = 17; duel.you.shield = 3; duel.you.focus = 4; duel.you.momentum = 2;
    duel.foe.life = 15; duel.foe.shield = 2; duel.foe.focus = 3; duel.foe.momentum = 1;
    duel.you.hand = ['duelists-arc', 'mothwing-aegis', 'thorn-confession', 'mend-the-veil', 'needle-psalm'];
    duel.foe.hand = ['borrowed-name', 'iron-lullaby', 'glass-fang', 'candle-tithe', 'mirror-psalm'];
    duel.you.suitHistory = ['veil', 'blade', 'rite', 'blade', 'hex', 'blade'];
    duel.foe.suitHistory = ['hex', 'veil', 'hex', 'blade', 'rite', 'hex'];
    duel.log = [
      'Round 6: VEIL blunts BLADE — your Mothwing Aegis surges to 8 Shield.',
      'Vesper\'s Glass Fang: 4 damage — 4 stopped by Shield, 0 through.',
      'Wither bites Sister Vesper for 1.',
    ];
    state.selectedId = 'duelists-arc';
    const reveal = resolveRound(duel, 'duelists-arc', 'borrowed-name');
    state.reveal = reveal;
    state.selectedId = null;
    duel.round = 7; // the reveal just resolved was round 7
    duel.you.hand = ['mothwing-aegis', 'thorn-confession', 'mend-the-veil', 'needle-psalm', 'execution-bloom'];
    render();
    return;
  }
  if (kind === 'victory' || kind === 'defeat') {
    duel.round = 11;
    duel.you.stats = { damageDealt: 31, damageTaken: 14, advantages: 6, cardsPlayed: 11, healed: 6 };
    duel.foe.stats.advantages = 3;
    if (kind === 'victory') {
      duel.you.life = 13; duel.you.shield = 4; duel.you.focus = 2; duel.you.momentum = 2;
      duel.foe.life = 6; duel.foe.shield = 0; duel.foe.focus = 1;
      duel.you.hand = ['execution-bloom', 'mothwing-aegis', 'needle-psalm', 'mend-the-veil', 'glass-fang'];
      duel.foe.hand = ['thorn-confession', 'candle-tithe', 'iron-lullaby', 'borrowed-name', 'glass-fang'];
      state.reveal = resolveRound(duel, 'execution-bloom', 'thorn-confession');
    } else {
      duel.you.life = 5; duel.you.shield = 0; duel.you.focus = 1;
      duel.foe.life = 16; duel.foe.shield = 5; duel.foe.focus = 3; duel.foe.momentum = 2;
      duel.you.hand = ['glass-fang', 'candle-tithe', 'needle-psalm', 'mothwing-aegis', 'second-breath'];
      duel.foe.hand = ['widows-arithmetic', 'iron-lullaby', 'mirror-psalm', 'borrowed-name', 'duelists-arc'];
      duel.you.stats.damageDealt = 12; duel.you.stats.advantages = 2; duel.foe.stats.advantages = 7;
      state.reveal = resolveRound(duel, 'glass-fang', 'widows-arithmetic');
    }
    render();
    showEnd();
  }
}

if (shot) shotState(shot);
else {
  // A live table behind the title, so the first paint already shows the game.
  state.duel = createDuel({ seed: 7 });
  render();
  renderTitle();
}
