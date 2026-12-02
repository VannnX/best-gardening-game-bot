// Sprout Hollow's world: the garden's state and every rule that moves it.
// Plots hold crops and soil moisture; days end, seasons turn, weather comes
// and goes, aphids visit, and the market pays. Nothing here draws or listens
// to input — render.js paints this state, input.js and main.js steer it.

import {
  BEDS, PLOT_COLS, PLOT_ROWS, BED_UNLOCK_COST, CAN_CAPACITY, BIG_CAN_CAPACITY,
  CROPS, CROP_ORDER, SEASONS, SEASON_ORDER, WEATHER, SHOP, FERTILIZER_COST,
  LADYBUG_BONUS, START_COINS, START_SEEDS, DAY_SECONDS, DAYS_PER_SEASON,
} from './config.js';
import { pick } from './random.js';

const PLOT_PAD = 14;
const PLOT_GAP = 8;

function seasonWeather(random, season) {
  const table = {
    spring: [['sunny', 0.35], ['cloudy', 0.3], ['rain', 0.3], ['heatwave', 0.05]],
    summer: [['sunny', 0.45], ['heatwave', 0.2], ['rain', 0.15], ['cloudy', 0.2]],
    autumn: [['sunny', 0.3], ['cloudy', 0.35], ['rain', 0.3], ['heatwave', 0.05]],
    winter: [['sunny', 0.3], ['cloudy', 0.3], ['frost', 0.3], ['rain', 0.1]],
  }[season];
  const roll = random();
  let acc = 0;
  for (const [name, weight] of table) {
    acc += weight;
    if (roll <= acc) return name;
  }
  return 'sunny';
}

export function createWorld(random) {
  const state = {
    seasonIndex: 0,
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    earnedSeason: 0,
    earnedTotal: 0,
    seeds: { ...START_SEEDS },
    basket: {},
    plots: [],
    beds: BEDS.map((b) => ({ ...b })),
    tool: 'can',
    seed: 'radish',
    canWater: CAN_CAPACITY,
    canCapacity: CAN_CAPACITY,
    hasBigCan: false,
    hasTrowel: false,
    fertilizer: 0,
    scarecrows: new Set(),
    weather: [],
    stars: { spring: 0, summer: 0, autumn: 0, winter: 0 },
    totalHarvests: 0,
    totalPlanted: 0,
    daysPlayed: 0,
    yearEnd: false,
    gardener: { x: 640, y: 560, tx: 640, ty: 560, face: 1, moving: false, watering: 0, planting: 0, harvesting: 0 },
    pending: null,
    toasts: [],
    fx: [],
    ladybug: null,
    seasonTip: SEASONS.spring.tip,
  };

  function buildPlots() {
    state.plots = [];
    state.beds.forEach((bed, bi) => {
      const pw = (bed.w - PLOT_PAD * 2 - PLOT_GAP * (PLOT_COLS - 1)) / PLOT_COLS;
      const ph = (bed.h - PLOT_PAD * 2 - PLOT_GAP * (PLOT_ROWS - 1)) / PLOT_ROWS;
      for (let r = 0; r < PLOT_ROWS; r += 1) {
        for (let c = 0; c < PLOT_COLS; c += 1) {
          state.plots.push({
            bed: bi, col: c, row: r,
            x: bed.x + PLOT_PAD + c * (pw + PLOT_GAP),
            y: bed.y + PLOT_PAD + r * (ph + PLOT_GAP),
            w: pw, h: ph,
            crop: null, moisture: 0, aphids: false,
          });
        }
      }
    });
  }

  function rollYearWeather() {
    state.weather = SEASON_ORDER.map((season) => {
      const days = [];
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) days.push(seasonWeather(random, season));
      return days;
    });
  }

  function season() {
    return SEASON_ORDER[state.seasonIndex];
  }

  function todayWeather() {
    return state.weather[state.seasonIndex][state.day - 1];
  }

  function say(text, kind = 'info') {
    state.toasts.push({ text, kind, t: 0 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function burst(kind, x, y, n = 6) {
    for (let i = 0; i < n; i += 1) {
      state.fx.push({ kind, x: x + (random() - 0.5) * 30, y: y + (random() - 0.5) * 16, t: 0, life: 0.7 + random() * 0.4 });
    }
  }

  function cropStage(plot) {
    if (!plot.crop) return -1;
    const def = CROPS[plot.crop.id];
    if (plot.crop.growth >= def.days) return 4;
    if (plot.crop.growth <= 0) return 0;
    return 1 + Math.floor((plot.crop.growth / def.days) * 3);
  }

  function plotAt(x, y) {
    for (const p of state.plots) {
      if (x >= p.x - 6 && x <= p.x + p.w + 6 && y >= p.y - 6 && y <= p.y + p.h + 6) return p;
    }
    return null;
  }

  function bedLocked(plot) {
    return state.beds[plot.bed].locked;
  }

  function canPlantHere(cropId) {
    return CROPS[cropId].seasons.includes(season());
  }

  function plantAt(plot, cropId) {
    const def = CROPS[cropId];
    if (state.seeds[cropId] <= 0) return { ok: false, event: 'noseed', text: `No ${def.name} seeds left — buy more in the shop (B).` };
    if (!canPlantHere(cropId)) return { ok: false, event: 'season', text: `${def.name} will not grow in ${SEASONS[season()].name}.` };
    state.seeds[cropId] -= 1;
    plot.crop = { id: cropId, growth: 0, wiltDays: 0, frozen: false, plantedDay: state.day };
    plot.moisture = Math.max(plot.moisture, 1);
    state.totalPlanted += 1;
    state.gardener.planting = 0.35;
    burst('leaf', plot.x + plot.w / 2, plot.y + plot.h / 2, 5);
    return { ok: true, event: 'planted', text: `Planted ${def.name}.` };
  }

  function waterAt(plot) {
    if (state.canWater <= 0) return { ok: false, event: 'empty', text: 'The can is empty — refill at the pond (R).' };
    state.canWater -= 1;
    plot.moisture = 2;
    if (plot.crop && plot.crop.wiltDays > 0) {
      plot.crop.wiltDays = 0;
      say(`${CROPS[plot.crop.id].name} revived!`, 'good');
    }
    state.gardener.watering = 0.45;
    burst('drop', plot.x + plot.w / 2, plot.y + plot.h / 2, 8);
    return { ok: true, event: 'watered', text: '' };
  }

  function harvestAt(plot) {
    if (state.ladybug && Math.hypot(state.ladybug.x - (plot.x + plot.w / 2), state.ladybug.y - (plot.y + plot.h / 2)) < 60) {
      state.coins += LADYBUG_BONUS;
      burst('heart', state.ladybug.x, state.ladybug.y, 6);
      const bed = state.ladybug.bed;
      state.plots.filter((p) => p.bed === bed).forEach((p) => { p.aphids = false; });
      state.ladybug = null;
      return { ok: true, event: 'ladybug', text: `A ladybug! +${LADYBUG_BONUS} coins, and the aphids on that bed fled.` };
    }
    if (plot.aphids && !(plot.crop && cropStage(plot) >= 4)) {
      plot.aphids = false;
      burst('leaf', plot.x + plot.w / 2, plot.y + plot.h / 2, 4);
      return { ok: true, event: 'aphids', text: 'Aphids shooed away.' };
    }
    if (!plot.crop) return { ok: false, event: 'nothing', text: 'Nothing to harvest here.' };
    if (cropStage(plot) < 4) {
      if (plot.aphids) {
        plot.aphids = false;
        burst('leaf', plot.x + plot.w / 2, plot.y + plot.h / 2, 4);
        return { ok: true, event: 'aphids', text: 'Aphids shooed away.' };
      }
      return { ok: false, event: 'unripe', text: `${CROPS[plot.crop.id].name} is not ripe yet.` };
    }
    const id = plot.crop.id;
    state.basket[id] = (state.basket[id] || 0) + 1;
    state.totalHarvests += 1;
    plot.crop = null;
    plot.moisture = Math.max(0, plot.moisture - 1);
    state.gardener.harvesting = 0.35;
    burst('sparkle', plot.x + plot.w / 2, plot.y + plot.h / 2, 8);
    return { ok: true, event: 'harvested', text: `Harvested ${CROPS[id].name} — it will sell at dusk.` };
  }

  function clearAt(plot) {
    if (bedLocked(plot)) return { ok: false, event: 'locked', text: 'This bed is wild. Clear it in the shop (B) for 60 coins.' };
    if (!plot.crop && !plot.aphids) return { ok: false, event: 'nothing', text: 'Nothing to clear here.' };
    if (plot.crop && cropStage(plot) === 4) return { ok: false, event: 'ripe', text: 'That crop is ripe — harvest it with the hand (3), not the shovel.' };
    const had = plot.crop ? CROPS[plot.crop.id].name : 'weeds';
    plot.crop = null;
    plot.aphids = false;
    burst('leaf', plot.x + plot.w / 2, plot.y + plot.h / 2, 5);
    return { ok: true, event: 'cleared', text: `Cleared the ${had}.` };
  }

  function useTool(plot) {
    if (!plot) return { ok: false, event: 'nothing', text: '' };
    if (bedLocked(plot)) {
      if (state.tool === 'shovel') return clearAt(plot);
      return { ok: false, event: 'locked', text: 'This bed is wild. Clear it in the shop (B) for 60 coins.' };
    }
    if (state.tool === 'seed') {
      if (plot.crop) return { ok: false, event: 'occupied', text: 'Something already grows here.' };
      return plantAt(plot, state.seed);
    }
    if (state.tool === 'can') return waterAt(plot);
    if (state.tool === 'hand') return harvestAt(plot);
    return clearAt(plot);
  }

  function refillCan() {
    if (state.canWater >= state.canCapacity) return { ok: false, event: 'full', text: 'The can is already full.' };
    state.canWater = state.canCapacity;
    burst('drop', 60, 380, 10);
    return { ok: true, event: 'refill', text: 'Can refilled at the pond.' };
  }

  function fertilize(plot) {
    if (state.fertilizer <= 0) return { ok: false, event: 'none', text: 'No fertilizer — buy some in the shop (B).' };
    if (!plot.crop) return { ok: false, event: 'nothing', text: 'Fertilizer needs a growing crop.' };
    if (cropStage(plot) >= 4) return { ok: false, event: 'ripe', text: 'That crop is already ripe.' };
    state.fertilizer -= 1;
    plot.crop.growth = Math.min(CROPS[plot.crop.id].days, plot.crop.growth + 1);
    burst('sparkle', plot.x + plot.w / 2, plot.y + plot.h / 2, 8);
    return { ok: true, event: 'fertilized', text: `${CROPS[plot.crop.id].name} jumps a day ahead!` };
  }

  function buy(itemId) {
    const item = SHOP.find((s) => s.id === itemId);
    if (!item) return { ok: false, text: 'No such ware.' };
    if (itemId === 'bed') {
      const locked = state.beds.find((b) => b.locked);
      if (!locked) return { ok: false, text: 'Every bed is already cleared.' };
      if (state.coins < item.cost) return { ok: false, text: `Need ${item.cost} coins to clear a bed.` };
      state.coins -= item.cost;
      locked.locked = false;
      burst('leaf', locked.x + locked.w / 2, locked.y + locked.h / 2, 12);
      return { ok: true, text: `${locked.name} cleared — six new plots!` };
    }
    if (itemId === 'bigcan' && state.hasBigCan) return { ok: false, text: 'You already carry the big can.' };
    if (itemId === 'trowel' && state.hasTrowel) return { ok: false, text: 'You already carry the golden trowel.' };
    if (state.coins < item.cost) return { ok: false, text: `Need ${item.cost} coins for ${item.name}.` };
    state.coins -= item.cost;
    if (itemId === 'fertilizer') state.fertilizer += 1;
    if (itemId === 'scarecrow') {
      const bed = state.beds.find((b) => !b.locked && !state.scarecrows.has(state.beds.indexOf(b)));
      if (!bed) {
        state.coins += item.cost;
        return { ok: false, text: 'Every open bed already has a scarecrow.' };
      }
      state.scarecrows.add(state.beds.indexOf(bed));
      burst('sparkle', bed.x + bed.w / 2, bed.y + bed.h / 2, 8);
      return { ok: true, text: `Scarecrow raised over ${bed.name} — no aphids there now.` };
    }
    if (itemId === 'bigcan') {
      state.hasBigCan = true;
      state.canCapacity = BIG_CAN_CAPACITY;
      state.canWater = BIG_CAN_CAPACITY;
    }
    if (itemId === 'trowel') state.hasTrowel = true;
    return { ok: true, text: `Bought ${item.name}.` };
  }

  function buySeedPack(cropId) {
    const def = CROPS[cropId];
    if (state.coins < def.pack) return { ok: false, text: `Need ${def.pack} coins for 5 ${def.name} seeds.` };
    state.coins -= def.pack;
    state.seeds[cropId] += 5;
    return { ok: true, text: `Bought 5 ${def.name} seeds.` };
  }

  function sellBasket() {
    const sold = [];
    let earned = 0;
    for (const id of CROP_ORDER) {
      const n = state.basket[id] || 0;
      if (n === 0) continue;
      const def = CROPS[id];
      const star = def.star === season();
      let value = n * def.sell * (star ? 2 : 1) + (state.hasTrowel ? n * 2 : 0);
      sold.push({ id, n, value, star });
      earned += value;
    }
    state.basket = {};
    state.coins += earned;
    state.earnedSeason += earned;
    state.earnedTotal += earned;
    return { sold, earned };
  }

  function morningPests() {
    const candidates = state.plots.filter((p) => p.crop && !bedLocked(p) && !state.scarecrows.has(p.bed) && !p.aphids);
    const count = Math.floor(random() * 3);
    for (let i = 0; i < count && candidates.length > 0; i += 1) {
      const p = candidates.splice(Math.floor(random() * candidates.length), 1)[0];
      p.aphids = true;
    }
    if (random() < 0.25) {
      const withAphids = state.plots.filter((p) => p.aphids);
      if (withAphids.length > 0) {
        const p = pick(random, withAphids);
        state.ladybug = { x: p.x + p.w / 2, y: p.y + p.h / 2, bed: p.bed };
      }
    }
    if (state.plots.some((p) => p.aphids)) say('Aphids! Shoo them off with the hand (3).', 'bad');
  }

  function endDay() {
    const weather = todayWeather();
    const summary = { sold: [], earned: 0, grew: 0, wilted: 0, froze: 0, eaten: 0, weather: null, seasonEnd: null, yearEnd: null };
    // Growth and moisture.
    for (const p of state.plots) {
      if (!p.crop) {
        p.moisture = weather === 'rain' ? 2 : Math.max(0, p.moisture - WEATHER[weather].dry);
        continue;
      }
      const def = CROPS[p.crop.id];
      if (weather === 'rain') p.moisture = 2;
      const inSeason = def.seasons.includes(season());
      if (p.crop.frozen) {
        if (weather !== 'frost') p.crop.frozen = false;
      } else if (weather === 'frost' && !['radish', 'carrot'].includes(p.crop.id) && random() < 0.5) {
        p.crop.frozen = true;
        summary.froze += 1;
      }
      if (!p.crop.frozen && inSeason) {
        if (p.moisture >= def.water) {
          p.crop.growth = Math.min(def.days, p.crop.growth + 1);
          summary.grew += 1;
          p.crop.wiltDays = 0;
        } else if (p.moisture === 0) {
          p.crop.wiltDays += 1;
          if (p.crop.wiltDays >= 3) {
            p.crop = null;
            summary.wilted += 1;
            continue;
          }
        }
      }
      if (p.aphids && p.crop) {
        p.crop.growth = Math.max(0, p.crop.growth - 1);
        summary.eaten += 1;
      }
      p.moisture = weather === 'rain' ? 2 : Math.max(0, p.moisture - WEATHER[weather].dry);
    }
    // Sales at dusk.
    const sale = sellBasket();
    summary.sold = sale.sold;
    summary.earned = sale.earned;
    state.daysPlayed += 1;
    state.dayTime = 0;
    // Advance the calendar.
    if (state.day < DAYS_PER_SEASON) {
      state.day += 1;
      morningPests();
      if (todayWeather() === 'rain') say('Rain today — every bed is watered free!', 'good');
      if (todayWeather() === 'heatwave') say('Heatwave! Beds will dry out fast.', 'bad');
      if (todayWeather() === 'frost') say('Frost tonight — tender crops may freeze.', 'bad');
    } else {
      const s = season();
      const quota = SEASONS[s].quota;
      const stars = state.earnedSeason >= quota * 1.5 ? 3 : state.earnedSeason >= quota ? 2 : state.earnedSeason >= quota * 0.5 ? 1 : 0;
      state.stars[s] = stars;
      summary.seasonEnd = { season: s, stars, quota, earned: state.earnedSeason };
      state.earnedSeason = 0;
      if (state.seasonIndex < SEASON_ORDER.length - 1) {
        state.seasonIndex += 1;
        state.day = 1;
        state.seasonTip = SEASONS[season()].tip;
        morningPests();
      } else {
        state.yearEnd = true;
        const totalStars = Object.values(state.stars).reduce((a, b) => a + b, 0);
        const rank = totalStars >= 12 ? 'Legend of the Hollow' : totalStars >= 10 ? 'Master Gardener' : totalStars >= 7 ? 'Green Thumb' : totalStars >= 4 ? 'Sprout Tender' : 'Seedling';
        summary.yearEnd = { stars: totalStars, rank, earned: state.earnedTotal, harvests: state.totalHarvests };
      }
    }
    // Tomorrow's weather, for the day-end card (null once the year is over).
    summary.weather = state.yearEnd ? null : todayWeather();
    return summary;
  }

  function reset() {
    state.seasonIndex = 0;
    state.day = 1;
    state.dayTime = 0;
    state.coins = START_COINS;
    state.earnedSeason = 0;
    state.earnedTotal = 0;
    state.seeds = { ...START_SEEDS };
    state.basket = {};
    state.beds = BEDS.map((b) => ({ ...b }));
    state.tool = 'can';
    state.seed = 'radish';
    state.canWater = CAN_CAPACITY;
    state.canCapacity = CAN_CAPACITY;
    state.hasBigCan = false;
    state.hasTrowel = false;
    state.fertilizer = 0;
    state.scarecrows = new Set();
    state.stars = { spring: 0, summer: 0, autumn: 0, winter: 0 };
    state.totalHarvests = 0;
    state.totalPlanted = 0;
    state.daysPlayed = 0;
    state.yearEnd = false;
    state.gardener = { x: 640, y: 560, tx: 640, ty: 560, face: 1, moving: false, watering: 0, planting: 0, harvesting: 0 };
    state.pending = null;
    state.toasts = [];
    state.fx = [];
    state.ladybug = null;
    state.seasonTip = SEASONS.spring.tip;
    buildPlots();
    rollYearWeather();
  }

  buildPlots();
  rollYearWeather();

  return {
    state,
    season,
    todayWeather,
    cropStage,
    plotAt,
    bedLocked,
    canPlantHere,
    useTool,
    refillCan,
    fertilize,
    buy,
    buySeedPack,
    endDay,
    reset,
    say,
    /** Teleport the gardener (used by the screenshot staging). */
    teleport(x, y) {
      state.gardener.x = x;
      state.gardener.y = y;
      state.gardener.tx = x;
      state.gardener.ty = y;
      state.gardener.moving = false;
      state.pending = null;
    },
    /** Advance the world clock by dt seconds (day timer + particles + toasts). */
    step(dt) {
      const g = state.gardener;
      if (g.watering > 0) g.watering -= dt;
      if (g.planting > 0) g.planting -= dt;
      if (g.harvesting > 0) g.harvesting -= dt;
      // Walk toward the target.
      const dx = g.tx - g.x;
      const dy = g.ty - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const speed = 300;
        const stepLen = Math.min(dist, speed * dt);
        g.x += (dx / dist) * stepLen;
        g.y += (dy / dist) * stepLen;
        g.face = dx < -1 ? -1 : dx > 1 ? 1 : g.face;
        g.moving = true;
      } else {
        g.moving = false;
        if (state.pending) {
          const job = state.pending;
          state.pending = null;
          return job();
        }
      }
      state.dayTime += dt;
      for (const t of state.toasts) t.t += dt;
      state.toasts = state.toasts.filter((t) => t.t < 3.2);
      for (const f of state.fx) f.t += dt;
      state.fx = state.fx.filter((f) => f.t < f.life);
      return null;
    },
  };
}
