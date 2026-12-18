// The Ninth Veil — opponent AI. Sister Vesper reads your habits: she weights
// the suits you have shown recently, prices every card in her hand against
// that read (expected stance advantage, lethal checks, shield value, focus
// economy), and commits the best. Difficulty widens or narrows her read.

import { SUITS, PASS_CARD, cardById } from './cards.js';
import { RULES, advantageOf, affordableCards } from './engine.js';

export const DIFFICULTIES = {
  novice: { label: 'Novice', blurb: 'Vesper toys with you. She reads loosely and blunders.', noise: 3.2, memory: 2, foeLifeBonus: -4 },
  adept: { label: 'Adept', blurb: 'A fair duel. Vesper reads your last few stances.', noise: 1.4, memory: 5, foeLifeBonus: 0 },
  master: { label: 'Master', blurb: 'Vesper remembers everything and hunts lethal.', noise: 0.35, memory: 99, foeLifeBonus: 4 },
};

// How likely is the opponent to show each suit next, from their recent
// history blended with what their focus can afford? Laplace-smoothed.
export function predictSuits(opponent, memory) {
  const recent = opponent.suitHistory.slice(-memory);
  const counts = { blade: 1, veil: 1, hex: 1, rite: 1 };
  recent.forEach((suit, i) => {
    counts[suit] += 1 + i / Math.max(1, recent.length); // recency weighs more
  });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const dist = {};
  for (const suit of Object.keys(counts)) dist[suit] = counts[suit] / total;
  return dist;
}

// Expected value of committing `card` for `me` against `opponent`,
// integrating over the predicted suit distribution.
export function evaluateCard(duel, me, opponent, card, dist) {
  let expectedAdvantage = 0;
  for (const [suit, p] of Object.entries(dist)) {
    expectedAdvantage += p * advantageOf(card.suit, suit);
  }
  const surge = me.momentum >= RULES.momentumCap ? RULES.momentumSurge : 0;
  const power = card.power + surge + Math.max(0, expectedAdvantage) * RULES.advantageBonus;
  let score = expectedAdvantage * 2.4; // winning the read also banks Momentum

  if (card.suit === 'blade' || card.suit === 'hex') {
    const through = Math.max(0, power - opponent.shield);
    score += through * 1.05;
    if (through >= opponent.life) score += 40; // lethal: take it
    if (card.suit === 'hex') score += 1.1; // disruption premium
  } else if (card.suit === 'veil') {
    const room = RULES.shieldCap - me.shield;
    const useful = Math.min(power, room);
    // Shield is worth more when hurt or when the foe loves blades.
    score += useful * (me.life <= 10 ? 0.95 : 0.72) * (0.7 + dist.blade + dist.hex * 0.6);
  } else if (card.suit === 'rite') {
    const missing = me.maxLife - me.life;
    if (card.id === 'mend-the-veil' || card.id === 'oracles-due') {
      score += Math.min(power, missing) * 0.95;
      if (missing === 0) score -= 3; // never heal a full veil
    }
  }
  for (const op of card.ops ?? []) {
    if (op.op === 'focus') score += op.n * 0.85;
    if (op.op === 'drain') score += op.n * 1.0;
    if (op.op === 'wither') score += op.n * 1.15;
    if (op.op === 'discard') score += 1.6;
    if (op.op === 'draw') score += op.n * 0.8;
    if (op.op === 'momentum') score += op.n * 0.7;
    if (op.op === 'reflect') score += op.n * 0.55 * (dist.blade + dist.hex);
  }
  // Focus economy: expensive cards must earn their cost; saving is a play.
  score -= card.cost * 0.55;
  if (me.focus - card.cost === 0 && duel.round < 4) score -= 0.6;
  // Desperation and closing: when behind late, prefer damage over setup.
  if (duel.round >= 12 && me.life < opponent.life && (card.suit === 'blade' || card.suit === 'hex')) score += 1.8;
  return score;
}

export function chooseAiCard(duel, me, opponent, difficultyKey, rng) {
  const diff = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.adept;
  const dist = predictSuits(opponent, diff.memory);
  const options = [...new Set(affordableCards(me))].map(cardById);
  options.push(PASS_CARD);
  let best = PASS_CARD;
  let bestScore = -Infinity;
  for (const card of options) {
    const score = evaluateCard(duel, me, opponent, card, dist) + (rng() - 0.5) * 2 * diff.noise;
    if (score > bestScore) {
      bestScore = score;
      best = card;
    }
  }
  return best.id;
}

// A greedy stand-in for a human player, used by the balance simulation:
// same evaluator, adept read, a little human noise.
export function chooseGreedyCard(duel, me, opponent, rng) {
  return chooseAiCard(duel, me, opponent, 'adept', rng);
}

export { SUITS };
