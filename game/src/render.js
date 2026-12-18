// The Ninth Veil — rendering. Every card face, panel and pip is drawn from
// live engine state; the screenshots are this same code at fixed seeds.

import { SUITS } from './cards.js';
import { RULES } from './engine.js';

const ICONS = {
  blade: '<svg viewBox="0 0 48 48" fill="none"><path d="M36 4 L42 4 L42 10 L20 34 L14 28 Z" fill="#fff7ed" stroke="#7f1d1d" stroke-width="2"/><path d="M12 30 L18 36 L10 44 L6 40 Z" fill="#f5b544" stroke="#7f1d1d" stroke-width="2"/></svg>',
  veil: '<svg viewBox="0 0 48 48" fill="none"><path d="M24 4 L40 10 V24 C40 34 33 41 24 45 C15 41 8 34 8 24 V10 Z" fill="#ecfdf5" stroke="#065f46" stroke-width="2"/><path d="M24 11 L33 15 V24 C33 30 29 35 24 38 C19 35 15 30 15 24 V15 Z" fill="#2dd4bf" opacity=".65"/></svg>',
  hex: '<svg viewBox="0 0 48 48" fill="none"><path d="M4 24 C12 12 36 12 44 24 C36 36 12 36 4 24 Z" fill="#f5f3ff" stroke="#4c1d95" stroke-width="2"/><circle cx="24" cy="24" r="8" fill="#7c3aed"/><circle cx="24" cy="24" r="3" fill="#ede9fe"/></svg>',
  rite: '<svg viewBox="0 0 48 48" fill="none"><path d="M24 4 C29 12 33 16 33 23 a9 9 0 1 1 -18 0 C15 16 19 12 24 4 Z" fill="#fff7ed" stroke="#92400e" stroke-width="2"/><path d="M24 16 C27 20 28 22 28 25 a4.5 4.5 0 1 1 -9 0 C19 22 21 20 24 16 Z" fill="#f59e0b"/><rect x="14" y="38" width="20" height="5" rx="2" fill="#92400e"/></svg>',
};

export function suitIcon(suit) {
  return ICONS[suit];
}

function powerWord(card) {
  if (card.suit === 'blade' || card.suit === 'hex') return 'DAMAGE';
  if (card.suit === 'veil') return 'SHIELD';
  if (card.id === 'candle-tithe' || card.isPass) return 'FOCUS';
  if (card.id === 'second-breath') return 'DRAW';
  return 'RESTORE';
}

export function cardHtml(card, { selected = false, affordable = true, keyHint = null, arena = false, powerBadge = null } = {}) {
  const classes = ['card', `suit-${card.suit}`];
  if (selected) classes.push('selected');
  if (!affordable) classes.push('unaffordable');
  if (arena) classes.push('arena-card', 'flip-in');
  return `<div class="${classes.join(' ')}" data-card-id="${card.id}" role="button" aria-label="${card.name}, ${SUITS[card.suit].label}, cost ${card.cost}, ${card.text}">
    <div class="cost">${card.cost}</div>
    ${powerBadge !== null ? `<div class="power-badge">${powerBadge}</div>` : ''}
    <div class="suit-band">${SUITS[card.suit].label}</div>
    <div class="card-name">${card.name}</div>
    <div class="medallion">${suitIcon(card.suit)}</div>
    <div class="power-line"><span class="power">${card.power}</span><span class="power-word">${powerWord(card)}</span></div>
    <div class="card-text">${card.text}</div>
    ${keyHint ? `<div class="key-hint">${keyHint}</div>` : ''}
  </div>`;
}

export function cardBackHtml(committed = false) {
  return `<div class="card-back${committed ? ' committed' : ''}">✦</div>`;
}

function pipsHtml(label, on, total, cls = '') {
  let pips = '';
  for (let i = 0; i < total; i++) pips += `<span class="pip ${cls}${i < on ? ' on' : ''}"></span>`;
  return `<span>${label}</span>${pips}`;
}

export function duelistPanelHtml(who, initial) {
  const pct = Math.max(0, Math.min(100, (who.life / who.maxLife) * 100));
  const low = who.life <= 7 ? ' low' : '';
  return `
    <div class="who"><div class="avatar">${initial}</div>
      <div><div class="name">${who.name}</div><div class="title">${who.title}</div></div></div>
    <div class="life-row"><span class="life-num">${Math.max(0, who.life)}</span>
      <span class="life-max">/ ${who.maxLife}</span><span class="life-label">LIFE</span></div>
    <div class="life-bar"><div class="life-fill${low}" style="width:${pct}%"></div></div>
    <div class="stat-row">
      <span class="shield">⛨ ${who.shield} SHIELD</span>
      ${who.wither > 0 ? `<span class="wither">☠ ${who.wither} WITHER</span>` : '<span style="color:#6b5cae">☠ 0 WITHER</span>'}
    </div>
    <div class="pips">${pipsHtml('FOCUS', who.focus, RULES.focusCap)}<span class="spacer"></span>${pipsHtml('MOMENTUM', who.momentum, RULES.momentumCap, 'mom')}</div>`;
}

export function trianglePanelHtml() {
  return `<h3>STANCE TRIANGLE · +3</h3>
    <div class="tri-line"><span class="c-blade">BLADE</span> cuts <span class="c-hex">HEX</span></div>
    <div class="tri-line"><span class="c-hex">HEX</span> unravels <span class="c-veil">VEIL</span></div>
    <div class="tri-line"><span class="c-veil">VEIL</span> blunts <span class="c-blade">BLADE</span></div>
    <div class="tri-line" style="color:#b7aede;font-size:11px"><span class="c-rite">RITE</span> restores, outside the triangle</div>`;
}

export function scorePanelHtml(duel, difficultyLabel, veilsTorn) {
  return `<div class="round-big">ROUND ${Math.min(duel.round, RULES.maxRounds)} <span style="color:#9d8fd0;font-size:14px">/ ${RULES.maxRounds}</span></div>
    <div class="score-line"><b>${Math.max(0, duel.you.life)}</b> — <b>${Math.max(0, duel.foe.life)}</b> LIFE · ${difficultyLabel.toUpperCase()}</div>
    <div class="score-line">VEILS TORN <b>${veilsTorn}</b> · READS <b>${duel.you.stats.advantages}–${duel.foe.stats.advantages}</b></div>`;
}

export function endSheetHtml(duel, veilsTorn) {
  const won = duel.winner === 'you';
  const draw = duel.winner === 'draw';
  const verdict = draw ? 'BOTH VEILS HOLD' : won ? 'VEIL TORN' : 'YOUR VEIL FALLS';
  const sub = draw
    ? 'Sixteen rounds and neither veil tore. Vesper inclines her head — a worthy standstill.'
    : won
      ? `Sister Vesper's veil splits from brow to hem. Behind it, another veil is already waiting.`
      : 'The ninth veil closes over your eyes like a hand over a candle. Vesper keeps her secret — this time.';
  const s = duel.you.stats;
  const reads = s.advantages + duel.foe.stats.advantages;
  const readPct = reads ? Math.round((s.advantages / reads) * 100) : 50;
  return `<div class="verdict">${verdict}</div>
    <div class="verdict-sub">${sub}</div>
    <div class="stats-grid">
      <div class="stat-box"><div class="v">${Math.min(duel.round, RULES.maxRounds)}</div><div class="k">ROUNDS</div></div>
      <div class="stat-box"><div class="v">${s.damageDealt}</div><div class="k">DAMAGE DEALT</div></div>
      <div class="stat-box"><div class="v">${s.advantages}</div><div class="k">READS WON</div></div>
      <div class="stat-box"><div class="v">${readPct}%</div><div class="k">READ RATE</div></div>
      <div class="stat-box"><div class="v">${veilsTorn + (won ? 1 : 0)}</div><div class="k">VEILS TORN</div></div>
    </div>
    <div class="end-buttons">
      <button class="big-btn" id="again-btn" type="button">${won ? 'FACE THE NEXT VEIL ⏎' : 'DUEL AGAIN ⏎'}</button>
      <button class="ghost-btn" id="title-btn" type="button">TITLE SCREEN</button>
    </div>`;
}
