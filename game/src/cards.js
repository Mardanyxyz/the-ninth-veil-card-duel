// The Ninth Veil — card pool. Cards are data; engine.js interprets the ops.
// Suits form a stance triangle: BLADE cuts HEX, HEX unravels VEIL, VEIL blunts BLADE.
// RITE stands outside the triangle: it restores, refocuses and draws.

export const SUITS = {
  blade: { label: 'BLADE', verb: 'cuts', beats: 'hex', color: '#e5484d', soft: '#ffd9d4' },
  veil: { label: 'VEIL', verb: 'blunts', beats: 'blade', color: '#2dd4bf', soft: '#c9f5ec' },
  hex: { label: 'HEX', verb: 'unravels', beats: 'veil', color: '#a78bfa', soft: '#e6defc' },
  rite: { label: 'RITE', verb: 'restores', beats: null, color: '#f5b544', soft: '#ffe9bd' },
};

// power = the big readable number on the card face (damage, shield or healing).
// ops are interpreted in order by resolveRound in engine.js.
export const CARD_POOL = [
  // ---- BLADE: direct damage, priced at roughly 2 damage per focus ----
  { id: 'glass-fang', name: 'Glass Fang', suit: 'blade', cost: 1, power: 4, copies: 3,
    text: 'Deal 4 damage.', flavor: 'It breaks beautifully, once.' },
  { id: 'duelists-arc', name: "Duelist's Arc", suit: 'blade', cost: 2, power: 7, copies: 2,
    text: 'Deal 7 damage.', flavor: 'A signature written in one stroke.' },
  { id: 'execution-bloom', name: 'Execution Bloom', suit: 'blade', cost: 3, power: 10, copies: 1,
    text: 'Deal 10 damage.', flavor: 'The garden keeps its own ledger.' },
  { id: 'needle-psalm', name: 'Needle Psalm', suit: 'blade', cost: 0, power: 2, copies: 2,
    text: 'Deal 2 damage. Gain 1 Momentum.', flavor: 'Sung under the breath, felt in the ribs.',
    ops: [{ op: 'momentum', n: 1 }] },

  // ---- VEIL: shield that persists until spent, priced above blade ----
  { id: 'mothwing-aegis', name: 'Mothwing Aegis', suit: 'veil', cost: 1, power: 5, copies: 3,
    text: 'Gain 5 Shield.', flavor: 'Soft wings, stubborn as doors.' },
  { id: 'iron-lullaby', name: 'Iron Lullaby', suit: 'veil', cost: 2, power: 8, copies: 2,
    text: 'Gain 8 Shield.', flavor: 'Sleep now. The wall will keep watch.' },
  { id: 'mirror-psalm', name: 'Mirror Psalm', suit: 'veil', cost: 2, power: 4, copies: 2,
    text: 'Gain 4 Shield. Reflect 3 damage.', flavor: 'Every blow hears its own echo.',
    ops: [{ op: 'reflect', n: 3 }] },
  { id: 'bastion-of-salt', name: 'Bastion of Salt', suit: 'veil', cost: 3, power: 12, copies: 1,
    text: 'Gain 12 Shield.', flavor: 'The sea left, but its argument stayed.' },

  // ---- HEX: damage plus disruption — drain, wither, discard ----
  { id: 'borrowed-name', name: 'Borrowed Name', suit: 'hex', cost: 1, power: 3, copies: 3,
    text: 'Deal 3 damage. Drain 1 Focus.', flavor: 'Answer to it once and it is yours forever.',
    ops: [{ op: 'drain', n: 1 }] },
  { id: 'clockwork-curse', name: 'Clockwork Curse', suit: 'hex', cost: 2, power: 5, copies: 2,
    text: 'Deal 5 damage. Foe discards a card.', flavor: 'It ticks in a pocket that is not yours.',
    ops: [{ op: 'discard', n: 1 }] },
  { id: 'thorn-confession', name: 'Thorn Confession', suit: 'hex', cost: 2, power: 4, copies: 2,
    text: 'Deal 4 damage. Apply 2 Wither.', flavor: 'The truth, admitted slowly, poisons.',
    ops: [{ op: 'wither', n: 2 }] },
  { id: 'widows-arithmetic', name: "Widow's Arithmetic", suit: 'hex', cost: 3, power: 7, copies: 1,
    text: 'Deal 7 damage. Drain 2 Focus.', flavor: 'She counts what the duel still owes her.',
    ops: [{ op: 'drain', n: 2 }] },

  // ---- RITE: healing, focus and draw — the engine of long duels ----
  { id: 'candle-tithe', name: 'Candle Tithe', suit: 'rite', cost: 0, power: 2, copies: 2,
    text: 'Gain 2 Focus.', flavor: 'A small flame, paid in advance.',
    ops: [{ op: 'focus', n: 2 }] },
  { id: 'mend-the-veil', name: 'Mend the Veil', suit: 'rite', cost: 2, power: 6, copies: 2,
    text: 'Restore 6 Life.', flavor: 'Thread, needle, and a steadier hand.' },
  { id: 'second-breath', name: 'Second Breath', suit: 'rite', cost: 1, power: 2, copies: 2,
    text: 'Draw 2 cards. Gain 1 Momentum.', flavor: 'The duel pauses. You do not.',
    ops: [{ op: 'draw', n: 2 }, { op: 'momentum', n: 1 }] },
  { id: 'oracles-due', name: "Oracle's Due", suit: 'rite', cost: 1, power: 3, copies: 2,
    text: 'Restore 3 Life. Gain 1 Focus.', flavor: 'Prophecy is just bookkeeping with candles.',
    ops: [{ op: 'focus', n: 1 }] },
];

export const PASS_CARD = {
  id: 'hold-breath', name: 'Hold Breath', suit: 'rite', cost: 0, power: 2, copies: 0,
  text: 'Gain 2 Focus. Always available.', flavor: 'Stillness is also a stance.',
  ops: [{ op: 'focus', n: 2 }], isPass: true,
};

export function cardById(id) {
  if (id === PASS_CARD.id) return PASS_CARD;
  return CARD_POOL.find((c) => c.id === id);
}

export function deckSize() {
  return CARD_POOL.reduce((sum, c) => sum + c.copies, 0);
}

// One mirrored 32-card deck per duelist: identical composition, shuffled apart,
// so the duel is decided by reads and timing, never by deckbuilding luck.
export function buildDeck(rng) {
  const deck = [];
  for (const card of CARD_POOL) {
    for (let i = 0; i < card.copies; i++) deck.push(card.id);
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
