# The Ninth Veil

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Mardanyxyz/the-ninth-veil-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Mardanyxyz/the-ninth-veil-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

![License: MIT](https://img.shields.io/github/license/Mardanyxyz/the-ninth-veil-card-duel?style=flat-square)
![Top language](https://img.shields.io/github/languages/top/Mardanyxyz/the-ninth-veil-card-duel?style=flat-square)
![Repo size](https://img.shields.io/github/repo-size/Mardanyxyz/the-ninth-veil-card-duel?style=flat-square)
![Last commit](https://img.shields.io/github/last-commit/Mardanyxyz/the-ninth-veil-card-duel?style=flat-square)

**A simultaneous-reveal card duel.** You and Sister Vesper secretly commit one
card, then flip together. **Blade cuts Hex · Hex unravels Veil · Veil blunts
Blade** — winning the stance read surges your card by +3 and banks Momentum.
First veil torn to 0 Life loses; after 16 rounds, higher Life wins.

Built for the make.fun bounty
[Make the best card game](https://make.fun/c/best-card-game-20261218-0000).

![The reveal: Blade cuts Hex](screenshots/2-reveal.jpg)

## How it plays

- **Commit in secret** — a 5-card hand from a mirrored 32-card deck (16 unique
  cards across Blade, Veil, Hex and Rite), or Hold Breath for +2 Focus. Cards
  cost Focus; you gain 1 Focus a round.
- **Reveal together** — stance advantage adds +3 power. Shields rise first, so
  a Veil flipped this round blunts a Blade flipped with it. Then blows land
  through Shield, hexes drain Focus, apply Wither and force discards, and
  Rites restore Life and draw.
- **Momentum** — winning the read banks Momentum; at 3, your next card surges
  +4. Vesper's AI reads the suits you have shown her and prices every card in
  her hand against that prediction, so feints and habit-breaking win duels.
- **Three difficulties** (Novice / Adept / Master) and an ascension ladder:
  tear one veil and the next keeper waits behind it, hardier than the last.

## Controls

Mouse click to commit, Enter (or the Reveal button) to flip. Keyboard:
`1`–`7` commit, `←`/`→` move selection, `Enter` reveal, `H` help, `M` mute,
`R` restart.

## Run it

Static files, no build step, no network requests, no assets — every card face
is drawn by the game's own code and every sound is synthesized with WebAudio.

```sh
# any static server works, e.g.
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Entry program (Node 22): copies `game/` and `screenshots/` to `/output` and
writes `dossier.json` via the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — the 1280×480 table, scaled to fit
- `game/src/cards.js` — the 16-card pool as data, suit triangle, deck builder
- `game/src/engine.js` — pure duel engine (zones, reveal resolution, wither)
- `game/src/ai.js` — Vesper's suit-prediction and card evaluator
- `game/src/render.js` — card faces, panels, pips, end screens
- `game/src/audio.js` — synthesized WebAudio cues
- `game/src/main.js` — screen flow, input, deterministic `?shot=` states
- `screenshots/` — title, reveal, victory and defeat, real renders at 1280×480

Balance was checked headlessly with the same engine: 400 mirror duels
(Adept vs Adept) split 46.3% / 50.2% with 3.5% draws over ~13 rounds — the
simultaneous reveal leaves no first-player edge to exploit.

## License

MIT — see [LICENSE](LICENSE).
