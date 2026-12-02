// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world — planting, watering, harvesting and ending
// days through the world's own methods — so the frame is what a real game
// looks like, and the same seed always gives the same frame.
//
//   start — the title screen over a spring morning, a few sprouts up.
//   play  — the cover: a summer afternoon, beds holding crops at every stage,
//           the watering can in hand, seeds and harvests in the bar below.
//   end   — the year-end festival, after a full year played by an autopilot.

import { CROPS, CROP_ORDER, SEASONS, SEASON_ORDER } from './config.js';

function setTool(world, tool) {
  world.state.tool = tool;
}

function setSeed(world, seed) {
  world.state.seed = seed;
  world.state.tool = 'seed';
}

/** Plant `crop` on the given plot indices (bed 0 = plots 0-5, bed 1 = 6-11, ...). */
function plantPlots(world, crop, indices) {
  setSeed(world, crop);
  for (const i of indices) {
    const plot = world.state.plots[i];
    if (!plot || plot.crop) continue;
    if (world.state.seeds[crop] <= 0) break;
    world.useTool(plot);
  }
}

/** Plant `crop` on every empty plot of the given beds. */
function plantBeds(world, crop, beds) {
  setSeed(world, crop);
  for (const plot of world.state.plots) {
    if (!beds.includes(plot.bed) || plot.crop) continue;
    if (world.state.seeds[crop] <= 0) break;
    world.useTool(plot);
  }
}

/** Water every plot that holds a crop, refilling the can as needed. */
function waterAll(world) {
  setTool(world, 'can');
  for (const plot of world.state.plots) {
    if (!plot.crop) continue;
    if (world.state.canWater <= 0) world.refillCan();
    world.useTool(plot);
  }
}

/** Harvest every ripe crop. */
function harvestAll(world) {
  setTool(world, 'hand');
  for (const plot of world.state.plots) {
    if (plot.crop && world.cropStage(plot) >= 4) world.useTool(plot);
  }
}

/** One full day of the autopilot: plant the season star where it fits, water, harvest, end. */
function autoDay(world) {
  const season = SEASON_ORDER[world.state.seasonIndex];
  const star = SEASONS[season].star;
  // Top up seeds when the purse allows.
  for (const id of CROP_ORDER) {
    if ((world.state.seeds[id] || 0) < 3 && world.state.coins >= CROPS[id].pack) world.buySeedPack(id);
  }
  // Plant the star crop first, then radishes in whatever is left.
  plantBeds(world, star, [0, 1, 2, 3]);
  plantBeds(world, 'radish', [0, 1, 2, 3]);
  waterAll(world);
  harvestAll(world);
  // Spend spare coins on clearing a wild bed.
  if (world.state.coins >= 60) world.buy('bed');
  return world.endDay();
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'end') {
    // A whole year, played by the autopilot through the real rules.
    let summary = null;
    for (let i = 0; i < 40 && !world.state.yearEnd; i += 1) summary = autoDay(world);
    world.state.fx = [];
    world.state.toasts = [];
    return { screen: 'yearend', yearSummary: summary && summary.yearEnd ? summary.yearEnd : { stars: 0, rank: 'Seedling', earned: 0, harvests: 0 } };
  }

  if (name === 'play') {
    // The cover: summer, day 5, three beds in full leaf. Four scripted days
    // of real play, so the beds hold crops at every stage at once.
    const s = world.state;
    s.seasonIndex = 1;
    s.coins = 214;
    s.earnedSeason = 96;
    for (const id of CROP_ORDER) s.seeds[id] = 9;
    s.beds[2].locked = false;
    // Summer day 1: the slow crops go in.
    plantPlots(world, 'pumpkin', [0, 1]);
    plantPlots(world, 'starberry', [3, 4]);
    plantPlots(world, 'tomato', [6, 7]);
    waterAll(world);
    world.endDay();
    // Day 2: carrots, and pumpkins in the third bed.
    plantPlots(world, 'carrot', [9, 10]);
    plantPlots(world, 'pumpkin', [12, 13]);
    waterAll(world);
    world.endDay();
    // Day 3: lettuce and radishes fill the gaps.
    plantPlots(world, 'lettuce', [2, 8]);
    plantPlots(world, 'radish', [5, 11]);
    waterAll(world);
    world.endDay();
    // Day 4: pick the ripe tomatoes, sow fresh radishes.
    harvestAll(world);
    plantPlots(world, 'radish', [14, 15]);
    waterAll(world);
    world.endDay();
    // Day 5, morning: pick a lettuce and a radish for the basket, so the
    // harvest is on show as well as the beds.
    setTool(world, 'hand');
    world.useTool(s.plots[2]);
    world.useTool(s.plots[5]);
    // Day 5, afternoon: a spread of stages, a basket with harvests, and the
    // gardener mid-water with the can in hand. Clear the stray aphids and
    // toasts the scripted days left, keeping one aphid plot for life.
    for (const p of s.plots) p.aphids = false;
    s.toasts = [];
    s.fx = [];
    setTool(world, 'can');
    s.canWater = 5;
    world.teleport(475, 304);
    world.state.gardener.face = -1;
    world.state.gardener.watering = 0.45;
    const aphidPlot = s.plots.find((p) => p.crop && p.crop.id === 'lettuce');
    if (aphidPlot) aphidPlot.aphids = true;
    world.say('Summer, day 5 — the garden is thriving!', 'good');
    return { screen: 'play' };
  }

  // start: a spring morning, title over the garden.
  plantBeds(world, 'radish', [0]);
  plantBeds(world, 'lettuce', [1]);
  waterAll(world);
  world.endDay();
  world.state.fx = [];
  world.state.toasts = [];
  setTool(world, 'can');
  world.teleport(640, 540);
  return { screen: 'title' };
}
