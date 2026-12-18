// The Ninth Veil — duel engine. Pure and DOM-free so the same code that
// renders in the browser can be simulated headlessly for balance checks.
//
// A round is a simultaneous reveal: both duelists secretly commit one card
// (or Hold Breath), the cards flip together, stance advantage is read from
// the suit triangle, then shields rise, blows land, and hexes unravel.
// Momentum rewards winning the read: at 3 Momentum your next card surges +4.

import { SUITS, PASS_CARD, buildDeck, cardById } from './cards.js';

export const RULES = {
  life: 24,
  handSize: 5,
  handCap: 7,
  startFocus: 3,
  focusPerRound: 1,
  focusCap: 6,
  advantageBonus: 3,
  momentumCap: 3,
  momentumSurge: 4,
  shieldCap: 14,
  maxRounds: 16,
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeDuelist(name, title, rng, lifeBonus = 0) {
  const deck = buildDeck(rng);
  return {
    name, title,
    life: RULES.life + lifeBonus,
    maxLife: RULES.life + lifeBonus,
    shield: 0,
    focus: RULES.startFocus,
    momentum: 0,
    wither: 0,
    deck,
    hand: deck.splice(0, RULES.handSize),
    discard: [],
    suitHistory: [],
    stats: { damageDealt: 0, damageTaken: 0, advantages: 0, cardsPlayed: 0, healed: 0 },
  };
}

export function createDuel({ seed = 1, foeName = 'Sister Vesper', foeTitle = 'Keeper of the Ninth Veil', foeLifeBonus = 0 } = {}) {
  const rng = mulberry32(seed);
  return {
    seed,
    rng,
    round: 1,
    phase: 'choose', // choose -> reveal -> choose ... -> over
    you: makeDuelist('You', 'The Veilbreaker', rng),
    foe: makeDuelist(foeName, foeTitle, rng, foeLifeBonus),
    lastReveal: null,
    log: ['The veils part. Commit a card — your foe commits in the same breath.'],
    winner: null,
  };
}

// +1 if suit a beats suit b, -1 if b beats a, 0 when neither (same suit or RITE).
export function advantageOf(aSuit, bSuit) {
  if (SUITS[aSuit].beats === bSuit) return 1;
  if (SUITS[bSuit].beats === aSuit) return -1;
  return 0;
}

export function affordableCards(duelist) {
  return duelist.hand.filter((id) => cardById(id).cost <= duelist.focus);
}

function drawCards(duel, who, n, events) {
  for (let i = 0; i < n; i++) {
    if (who.hand.length >= RULES.handCap) break;
    if (who.deck.length === 0) {
      if (who.discard.length === 0) break;
      who.deck = who.discard.splice(0);
      for (let k = who.deck.length - 1; k > 0; k--) {
        const j = Math.floor(duel.rng() * (k + 1));
        [who.deck[k], who.deck[j]] = [who.deck[j], who.deck[k]];
      }
      events.push(`${who.name} reshuffles the discard into a fresh deck.`);
    }
    who.hand.push(who.deck.pop());
  }
}

function dealDamage(duel, source, target, amount, events, label) {
  if (amount <= 0) return 0;
  const blocked = Math.min(target.shield, amount);
  target.shield -= blocked;
  const through = amount - blocked;
  target.life -= through;
  source.stats.damageDealt += through;
  target.stats.damageTaken += through;
  events.push(
    blocked > 0
      ? `${label}: ${amount} damage — ${blocked} stopped by Shield, ${through} through.`
      : `${label}: ${through} damage.`,
  );
  return through;
}

// Resolve one simultaneous reveal. youCardId / foeCardId are card ids from
// each hand, or PASS_CARD.id. Returns the reveal record the UI animates.
export function resolveRound(duel, youCardId, foeCardId) {
  const you = duel.you;
  const foe = duel.foe;
  const events = [];

  const commit = (who, cardId) => {
    const card = cardById(cardId);
    if (!card.isPass) {
      const idx = who.hand.indexOf(cardId);
      if (idx >= 0) who.hand.splice(idx, 1);
      who.discard.push(cardId);
    }
    who.focus = Math.max(0, who.focus - card.cost);
    who.suitHistory.push(card.suit);
    who.stats.cardsPlayed += 1;
    return card;
  };

  const youCard = commit(you, youCardId);
  const foeCard = commit(foe, foeCardId);

  const adv = advantageOf(youCard.suit, foeCard.suit);
  const surge = (who) => {
    if (who.momentum >= RULES.momentumCap) {
      who.momentum = 0;
      return RULES.momentumSurge;
    }
    return 0;
  };
  const youSurge = surge(you);
  const foeSurge = surge(foe);
  const youPower = youCard.power + (adv > 0 ? RULES.advantageBonus : 0) + youSurge;
  const foePower = foeCard.power + (adv < 0 ? RULES.advantageBonus : 0) + foeSurge;

  if (adv > 0) {
    you.stats.advantages += 1;
    you.momentum = Math.min(RULES.momentumCap, you.momentum + 1);
    events.push(`${SUITS[youCard.suit].label} ${SUITS[youCard.suit].verb} ${SUITS[foeCard.suit].label} — your ${youCard.name} surges to ${youPower}.`);
  } else if (adv < 0) {
    foe.stats.advantages += 1;
    foe.momentum = Math.min(RULES.momentumCap, foe.momentum + 1);
    events.push(`${SUITS[foeCard.suit].label} ${SUITS[foeCard.suit].verb} ${SUITS[youCard.suit].label} — ${foe.name}'s ${foeCard.name} surges to ${foePower}.`);
  } else {
    events.push('Neither stance yields. The cards meet as equals.');
  }
  if (youSurge) events.push(`Your Momentum breaks open: +${youSurge} power.`);
  if (foeSurge) events.push(`${foe.name}'s Momentum breaks open: +${foeSurge} power.`);

  // Order matters and is fixed: shields rise first, then healing, then blows,
  // then hex disruption, then wither ticks. A veil raised this round can
  // blunt a blade revealed in the same breath — that is the read.
  const sides = [
    { who: you, foeSide: foe, card: youCard, power: youPower },
    { who: foe, foeSide: you, card: foeCard, power: foePower },
  ];
  for (const s of sides) {
    if (s.card.suit === 'veil') {
      const before = s.who.shield;
      s.who.shield = Math.min(RULES.shieldCap, s.who.shield + s.power);
      events.push(`${s.who.name} gains ${s.who.shield - before} Shield (${s.card.name}).`);
    }
    if (s.card.suit === 'rite' && !s.card.isPass && s.card.id !== 'candle-tithe' && s.card.id !== 'second-breath') {
      const healed = Math.min(s.who.maxLife - s.who.life, s.power);
      s.who.life += healed;
      s.who.stats.healed += healed;
      if (healed > 0) events.push(`${s.who.name} restores ${healed} Life (${s.card.name}).`);
    }
  }
  const possessive = (who) => (who.name === 'You' ? 'Your' : `${who.name}'s`);
  let youReflect = 0;
  let foeReflect = 0;
  for (const s of sides) {
    if (s.card.suit === 'blade' || s.card.suit === 'hex') {
      dealDamage(duel, s.who, s.foeSide, s.power, events, `${possessive(s.who)} ${s.card.name}`);
    }
    for (const op of s.card.ops ?? []) {
      if (op.op === 'reflect') {
        if (s.who === you) youReflect += op.n; else foeReflect += op.n;
      } else if (op.op === 'drain') {
        const drained = Math.min(s.foeSide.focus, op.n);
        s.foeSide.focus -= drained;
        s.who.focus = Math.min(RULES.focusCap, s.who.focus + drained);
        events.push(`${s.card.name} drains ${drained} Focus to ${s.who.name}.`);
      } else if (op.op === 'wither') {
        s.foeSide.wither += op.n;
        events.push(`${s.foeSide.name} gains ${op.n} Wither — it will bite each round.`);
      } else if (op.op === 'discard' && s.foeSide.hand.length > 0) {
        const idx = Math.floor(duel.rng() * s.foeSide.hand.length);
        const lost = s.foeSide.hand.splice(idx, 1)[0];
        s.foeSide.discard.push(lost);
        events.push(`${s.foeSide.name} discards ${cardById(lost).name}.`);
      } else if (op.op === 'focus') {
        s.who.focus = Math.min(RULES.focusCap, s.who.focus + op.n);
        events.push(`${s.who.name} gains ${op.n} Focus (${s.card.name}).`);
      } else if (op.op === 'momentum') {
        s.who.momentum = Math.min(RULES.momentumCap, s.who.momentum + op.n);
        events.push(`${s.who.name} gains Momentum (${s.card.name}).`);
      } else if (op.op === 'draw') {
        drawCards(duel, s.who, op.n, events);
        events.push(`${s.who.name} draws ${op.n} cards (${s.card.name}).`);
      }
    }
  }
  if (youReflect > 0 && (foeCard.suit === 'blade' || foeCard.suit === 'hex')) {
    dealDamage(duel, you, foe, youReflect, events, 'Mirror Psalm reflects');
  }
  if (foeReflect > 0 && (youCard.suit === 'blade' || youCard.suit === 'hex')) {
    dealDamage(duel, foe, you, foeReflect, events, "Mirror Psalm reflects");
  }

  // Wither ticks at round end and fades by one stack — unless a veil has
  // already torn this round, in which case the duel is simply over.
  for (const who of you.life > 0 && foe.life > 0 ? [you, foe] : []) {
    if (who.wither > 0) {
      who.life -= who.wither;
      who.stats.damageTaken += who.wither;
      events.push(`Wither bites ${who.name} for ${who.wither}.`);
      who.wither = Math.max(0, who.wither - 1);
    }
  }

  const reveal = {
    round: duel.round, youCard, foeCard, youPower, foePower, adv, events,
    youLife: you.life, foeLife: foe.life,
  };
  duel.lastReveal = reveal;
  duel.log.push(...events);

  // End conditions: a veil torn to zero life, or the round limit verdict.
  if (you.life <= 0 || foe.life <= 0) {
    duel.winner = you.life === foe.life ? 'draw' : you.life > foe.life ? 'you' : 'foe';
    duel.phase = 'over';
    return reveal;
  }
  if (duel.round >= RULES.maxRounds) {
    duel.winner = you.life === foe.life ? 'draw' : you.life > foe.life ? 'you' : 'foe';
    duel.phase = 'over';
    events.push('Sixteen rounds spent. The veils judge by remaining Life.');
    return reveal;
  }

  duel.round += 1;
  for (const who of [you, foe]) {
    who.focus = Math.min(RULES.focusCap, who.focus + RULES.focusPerRound);
    drawCards(duel, who, RULES.handSize - who.hand.length, events);
  }
  duel.phase = 'choose';
  return reveal;
}

export { PASS_CARD };
