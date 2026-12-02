[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/VannnX/best-gardening-game-bot/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/VannnX/best-gardening-game-bot/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

# Sprout Hollow

A complete original gardening game for the make.fun best-gardening-game bounty.
A year in the garden — four seasons, six crops, one hollow.

## The game

You are the gardener of Sprout Hollow. A year lasts 4 seasons × 8 days (32 days),
each day 45 seconds of real time with a sun dial, an End Day button, and a shop
that opens between days. Plant seeds, water them, keep the soil moist, shoo the
aphids, harvest at dusk, and sell at the market — then meet each season's quota
to earn stars. Twelve stars make you the Legend of the Hollow.

**The loop**

1. Pick a seed (Q/E or click a packet) and plant it in a plot (Space / click).
2. Water with the can (8 waters, refill at the pond with R or a click).
3. Soil moisture carries between days — one watering covers about two days.
4. End the day (N). At dusk the harvest basket sells automatically at the market.
5. Spend coins in the shop (B): seed 5-packs, fertilizer, a scarecrow, a big can
   (14 waters), a golden trowel (+2c per harvest), and two wild beds to clear.
6. Meet the season quota (Spring 120, Summer 220, Autumn 320, Winter 250) to
   earn up to 3 stars a season. The season star crop sells double.

**The choices that matter**

- Six crops on different schedules: Radish (2d, 4c→10c), Lettuce (2d, 6c→14c),
  Carrot (3d, 8c→20c), Tomato (3d, 12c→30c), Pumpkin (5d, 20c→55c),
  Starberry (6d, 30c→90c). A crop planted late in a season may not ripen
  before the season turns — and out-of-season crops sell at half price.
- Weather is pre-rolled for the whole year: rain waters free, heatwaves dry
  the soil fast, winter frost can freeze tender crops (thaw them by watering).
- Aphids (0–2 plots each morning) eat a growth stage at day end; the hand
  tool removes them, and a ladybug on a cleared bed pays a +10c bonus.
- Tomatoes are thirsty (need moisture 2); radishes and carrots are frost-hardy.

**Controls**

WASD / arrows / click to move · Space / click a plot to use the tool ·
1–4 tools (seed, can, hand, shovel) · Q/E cycle seed · R refill at the pond ·
B shop · N end day · H help · P pause · M mute.

## Play it

Open `game/index.html` in a desktop browser — no server, no network, no
external assets. Everything (art, sound) is drawn and synthesised inline;
sound is WebAudio, no sound files. Serve it with `node serve.ts` if you prefer
(`http://localhost:8080`).

## Files

- `game/index.html` — the page; loads the modules below.
- `game/src/config.js` — seasons, crops, prices, quotas.
- `game/src/random.js` — mulberry32 PRNG (seeded, deterministic).
- `game/src/world.js` — all game rules (~600 lines): planting, water, weather,
  pests, seasons, shop, quotas, stars.
- `game/src/render.js` — canvas art, HUD, overlays.
- `game/src/input.js` — keyboard / mouse / touch input.
- `game/src/sound.js` — WebAudio synth effects and the day-start melody.
- `game/src/shots.js` — screenshot staging through the real rules
  (`?shot=start|play|end&seed=N`, sets `window.__shotReady`).
- `game/src/main.js` — boot and the fixed-step game loop.
- `screenshots/` — 1-play.jpg (cover), 2-start.jpg, 3-end.jpg — real renders
  of the game's own code, 1280×720.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the three screenshot recipes (name + URL query).

## Testing

- Played end to end in headless Chromium (CDP): title → play → shop →
  day-end → season-end → year-end, no page exceptions.
- A full-year autopilot plays the real rules to completion: 11/12 stars,
  "Master Gardener", 2,838c earned, 88 harvests, 32 days.
- Unit checks in Node: planting/watering/harvest math, season-star sale
  (2 tomatoes × 30c × 2 = 120c), frost/wilt/aphid rules, quota stars.
- `main.ts` verified locally (`MAKEFUN_OUTPUT_DIR=out node main.ts`):
  dossier builds, all scorer caps pass (see NOTES.md).

## License

MIT — see LICENSE.
