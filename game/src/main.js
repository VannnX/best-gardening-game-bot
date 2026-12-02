// Sprout Hollow — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between screens: title, play, paused, help, shop,
// and the day-end, season-end and year-end cards.
//
// ?seed=N fixes the year's weather and pests. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, CROP_ORDER, DAY_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_USE, ACTION_END_DAY, ACTION_SHOP, ACTION_HELP, ACTION_PAUSE,
  ACTION_REFILL, ACTION_FERTILIZE, ACTION_MUTE, createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

const MAX_FRAME = 0.25;
const REACH = 95;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const sound = createSound();
const state = world.state;

const ui = {
  hoverPlot: null,
  hoverTool: null,
  hoverSeed: null,
  hoverButton: null,
  daySummary: null,
  yearSummary: null,
  best: 0,
  muted: sound.muted,
};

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
    // Storage can be off: the best then lasts this visit only.
  }
}

ui.best = readBest();

function announce(message) {
  status.textContent = message;
}

function react(result) {
  if (!result) return;
  if (result.text) world.say(result.text, result.ok ? 'good' : 'bad');
  if (!result.ok) {
    if (result.event === 'empty' || result.event === 'noseed' || result.event === 'season' || result.event === 'locked') sound.error();
    return;
  }
  if (result.event === 'planted') sound.plant();
  else if (result.event === 'watered') sound.water();
  else if (result.event === 'harvested' || result.event === 'ladybug') sound.harvest();
  else if (result.event === 'cleared' || result.event === 'aphids') sound.shovel();
  else if (result.event === 'refill') sound.water();
  else if (result.event === 'fertilized') sound.coin();
}

function nearestPlot() {
  const g = state.gardener;
  let bestPlot = null;
  let bestDist = REACH;
  for (const p of state.plots) {
    const d = Math.hypot(p.x + p.w / 2 - g.x, p.y + p.h / 2 - g.y);
    if (d < bestDist) {
      bestDist = d;
      bestPlot = p;
    }
  }
  return bestPlot;
}

function walkToAndUse(plot) {
  const g = state.gardener;
  const cx = plot.x + plot.w / 2;
  const cy = plot.y + plot.h / 2;
  const dist = Math.hypot(cx - g.x, cy - g.y);
  if (dist < REACH) {
    react(world.useTool(plot));
    return;
  }
  // Walk to the plot's near edge, then use the tool on arrival.
  const standY = plot.y + plot.h + 24;
  g.tx = cx;
  g.ty = standY;
  state.pending = () => world.useTool(plot);
}

function showDayEnd(summary) {
  ui.daySummary = summary;
  if (summary.yearEnd) {
    ui.yearSummary = summary.yearEnd;
    if (summary.yearEnd.stars > ui.best) {
      ui.best = summary.yearEnd.stars;
      saveBest(ui.best);
    }
    sound.yearEnd();
    return 'yearend';
  }
  if (summary.seasonEnd) {
    sound.seasonEnd(summary.seasonEnd.stars);
    return 'season';
  }
  if (summary.earned > 0) sound.coin();
  return 'dayend';
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.yearSummary) ui.yearSummary = scene.yearSummary;
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, ui, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();
  let layout = null;
  let prevScreen = 'play';

  function startGame() {
    world.reset();
    screen = 'play';
    sound.unlock();
    sound.dayStart();
    announce('Playing. Spring, day 1. Plant seeds, water them, harvest at dusk.');
  }

  function endDayNow() {
    const summary = world.endDay();
    screen = showDayEnd(summary);
    if (screen === 'play') screen = 'dayend';
    announce(screen === 'yearend' ? `The year is done. ${summary.yearEnd.rank}, ${summary.yearEnd.stars} stars.` : 'Day over. See what the garden did.');
  }

  function inRect(r, x, y) {
    return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function handleClick(click) {
    sound.unlock();
    const { x, y } = click;
    if (screen === 'title') {
      startGame();
      return;
    }
    // Overlay buttons first.
    if (layout && layout.overlay) {
      if (inRect(layout.overlay.close, x, y)) {
        sound.click();
        if (screen === 'yearend') {
          world.reset();
          screen = 'title';
        } else {
          screen = 'play';
        }
        return;
      }
      if (screen === 'shop') {
        for (const item of layout.overlay.items) {
          if (inRect(item.rect, x, y)) {
            const r = world.buy(item.id);
            world.say(r.text, r.ok ? 'good' : 'bad');
            if (r.ok) sound.coin();
            else sound.error();
            return;
          }
        }
        for (const sp of layout.overlay.seeds) {
          if (inRect(sp.rect, x, y)) {
            const r = world.buySeedPack(sp.id);
            world.say(r.text, r.ok ? 'good' : 'bad');
            if (r.ok) sound.coin();
            else sound.error();
            return;
          }
        }
      }
      return;
    }
    if (screen !== 'play') return;
    // Mute toggle.
    if (inRect(layout.buttons.mute, x, y)) {
      ui.muted = sound.toggleMute();
      world.say(ui.muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    // Toolbelt.
    for (const tool of layout.tools) {
      if (inRect(tool.rect, x, y)) {
        state.tool = tool.id;
        sound.click();
        return;
      }
    }
    // Seed packets: the + buys, the packet selects.
    for (const sp of layout.seeds) {
      if (inRect(sp.plus, x, y)) {
        const r = world.buySeedPack(sp.id);
        world.say(r.text, r.ok ? 'good' : 'bad');
        if (r.ok) sound.coin();
        else sound.error();
        return;
      }
      if (inRect(sp.rect, x, y)) {
        state.seed = sp.id;
        state.tool = 'seed';
        sound.click();
        return;
      }
    }
    // Buttons.
    if (inRect(layout.buttons.shop, x, y)) {
      screen = 'shop';
      sound.click();
      return;
    }
    if (inRect(layout.buttons.endDay, x, y)) {
      endDayNow();
      return;
    }
    if (inRect(layout.buttons.help, x, y)) {
      prevScreen = 'play';
      screen = 'help';
      sound.click();
      return;
    }
    // The pond refills the can.
    if (inRect(layout.pond, x, y)) {
      react(world.refillCan());
      return;
    }
    // A plot: walk there and use the tool.
    const plot = world.plotAt(x, y);
    if (plot) {
      walkToAndUse(plot);
      return;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    const cycle = input.takeSeedCycle();
    if (toolKey) {
      state.tool = toolKey;
      sound.click();
    }
    if (cycle !== 0) {
      const i = CROP_ORDER.indexOf(state.seed);
      const next = CROP_ORDER[(i + cycle + CROP_ORDER.length) % CROP_ORDER.length];
      state.seed = next;
      state.tool = 'seed';
      sound.click();
    }
    if (actions & ACTION_MUTE) {
      ui.muted = sound.toggleMute();
      world.say(ui.muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === 'title') {
      if (actions & (ACTION_USE | ACTION_END_DAY | ACTION_SHOP | ACTION_HELP)) startGame();
      return;
    }
    if (screen === 'yearend') {
      if (actions & ACTION_USE) {
        world.reset();
        screen = 'title';
      }
      return;
    }
    if (screen === 'dayend' || screen === 'season') {
      if (actions & (ACTION_USE | ACTION_END_DAY)) screen = 'play';
      return;
    }
    if (screen === 'help' || screen === 'shop') {
      if (actions & (ACTION_HELP | ACTION_SHOP | ACTION_PAUSE | ACTION_USE)) screen = 'play';
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = screen === 'paused' ? 'play' : 'paused';
      return;
    }
    if (screen === 'paused') return;
    if (actions & ACTION_HELP) {
      prevScreen = 'play';
      screen = 'help';
      return;
    }
    if (actions & ACTION_SHOP) {
      screen = 'shop';
      return;
    }
    if (actions & ACTION_END_DAY) {
      endDayNow();
      return;
    }
    if (actions & ACTION_REFILL) react(world.refillCan());
    if (actions & ACTION_FERTILIZE) {
      const plot = nearestPlot();
      if (plot) react(world.fertilize(plot));
    }
    if (actions & ACTION_USE) {
      const plot = nearestPlot();
      if (plot) react(world.useTool(plot));
      else world.say('Move closer to a bed to use that tool.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const t = now / 1000;
    // Hover tracking.
    const m = input.mouse;
    ui.hoverPlot = screen === 'play' ? world.plotAt(m.x, m.y) : null;
    ui.hoverTool = null;
    ui.hoverSeed = null;
    ui.hoverButton = null;
    if (layout) {
      for (const tool of layout.tools) if (inRect(tool.rect, m.x, m.y)) ui.hoverTool = tool.id;
      for (const sp of layout.seeds) if (inRect(sp.rect, m.x, m.y)) ui.hoverSeed = sp.id;
      for (const [key, r] of Object.entries(layout.buttons)) if (inRect(r, m.x, m.y)) ui.hoverButton = key;
    }
    const click = input.takeClick();
    if (click) handleClick(click);
    handleActions();
    if (screen === 'play') {
      // Held movement steers the gardener.
      const dir = input.direction();
      const g = state.gardener;
      if (dir.x !== 0 || dir.y !== 0) {
        g.tx = g.x + dir.x * 60;
        g.ty = g.y + dir.y * 60;
        state.pending = null;
      }
      accumulator += dt;
      while (accumulator >= STEP && screen === 'play') {
        const done = world.step(STEP);
        if (done) react(done);
        accumulator -= STEP;
        // The day ends on its own when the sun sets.
        if (state.dayTime >= DAY_SECONDS && !state.yearEnd) {
          endDayNow();
          accumulator = 0;
        }
      }
    } else if (screen === 'title') {
      world.step(0);
    }
    layout = renderer.draw(state, screen, ui, t);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') screen = 'paused';
  });

  announce('Sprout Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
