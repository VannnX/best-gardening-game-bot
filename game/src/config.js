// Sprout Hollow — every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 45;
export const DAYS_PER_SEASON = 8;

/** Beds: four beds of six plots (3 columns x 2 rows). Beds 2 and 3 start wild. */
export const BEDS = [
  { x: 150, y: 108, w: 300, h: 178, locked: false, name: 'Bed A' },
  { x: 500, y: 108, w: 300, h: 178, locked: false, name: 'Bed B' },
  { x: 150, y: 322, w: 300, h: 178, locked: true, name: 'Bed C' },
  { x: 500, y: 322, w: 300, h: 178, locked: true, name: 'Bed D' },
];
export const PLOT_COLS = 3;
export const PLOT_ROWS = 2;
export const BED_UNLOCK_COST = 60;
export const CAN_CAPACITY = 8;
export const BIG_CAN_CAPACITY = 14;

/** Tools, in toolbelt order. */
export const TOOLS = [
  { id: 'seed', key: '1', name: 'Seeds', hint: 'plant the selected seed' },
  { id: 'can', key: '2', name: 'Watering can', hint: 'water a plot (R refills at the pond)' },
  { id: 'hand', key: '3', name: 'Hand', hint: 'harvest a ready crop, shoo aphids' },
  { id: 'shovel', key: '4', name: 'Shovel', hint: 'clear a withered crop or weeds' },
];

/**
 * Crops. days = watered days to grow ripe. water = moisture the plot must hold
 * at day end to grow (tomatoes are thirsty). seasons = where it can be planted.
 * star = the season it is the star of (sells double then).
 */
export const CROPS = {
  radish: { name: 'Radish', seed: 4, sell: 10, days: 2, water: 1, pack: 18, seasons: ['spring', 'summer', 'autumn', 'winter'], star: 'winter', colour: '#e5536b', leaf: '#5cb85c', blurb: 'Hardy and quick. Grows even in frost.' },
  lettuce: { name: 'Lettuce', seed: 6, sell: 14, days: 2, water: 1, pack: 25, seasons: ['spring', 'summer', 'autumn'], star: 'spring', colour: '#7dc383', leaf: '#7ed67e', blurb: 'Crisp spring leaves. Loves mild days.' },
  carrot: { name: 'Carrot', seed: 8, sell: 20, days: 3, water: 1, pack: 35, seasons: ['spring', 'summer', 'autumn', 'winter'], star: null, colour: '#ef8f3c', leaf: '#55a04e', blurb: 'Sweet roots. Patient and frost-hardy.' },
  tomato: { name: 'Tomato', seed: 12, sell: 30, days: 3, water: 2, pack: 50, seasons: ['spring', 'summer', 'autumn'], star: 'summer', colour: '#e8402f', leaf: '#55a04e', blurb: 'Thirsty summer fruit. Keep it well watered.' },
  pumpkin: { name: 'Pumpkin', seed: 20, sell: 55, days: 5, water: 1, pack: 85, seasons: ['summer', 'autumn'], star: 'autumn', colour: '#f28c1e', leaf: '#5aa347', blurb: 'Slow and grand. The pride of autumn.' },
  starberry: { name: 'Starberry', seed: 30, sell: 90, days: 6, water: 1, pack: 120, seasons: ['spring', 'summer', 'autumn'], star: null, colour: '#b678e8', leaf: '#6cbf6a', blurb: 'A rare glowing berry. Worth the wait.' },
};
export const CROP_ORDER = ['radish', 'lettuce', 'carrot', 'tomato', 'pumpkin', 'starberry'];

export const SEASONS = {
  spring: { name: 'Spring', quota: 120, sky: '#aee3f5', star: 'lettuce', ground: '#8fce6e', tip: 'Mild days. Lettuce is the season star and sells double.' },
  summer: { name: 'Summer', quota: 220, sky: '#ffe9a8', star: 'tomato', ground: '#a8c95e', tip: 'Long hot days. Tomatoes are the season star. Watch for heatwaves.' },
  autumn: { name: 'Autumn', quota: 320, sky: '#ffd9a0', star: 'pumpkin', ground: '#c9a45c', tip: 'Golden light. Pumpkins are the season star and pay best.' },
  winter: { name: 'Winter', quota: 250, sky: '#dfe9f5', star: 'radish', ground: '#e8eef2', tip: 'Frost bites. Only radish and carrot grow; radish is the star.' },
};
export const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];

/** Weather: what the day brings. dry = moisture lost at day end. */
export const WEATHER = {
  sunny: { name: 'Sunny', icon: '☀', dry: 1, blurb: 'A clear day. Crops dry as usual.' },
  cloudy: { name: 'Cloudy', icon: '☁', dry: 1, blurb: 'Soft light. Nothing dries out fast.' },
  rain: { name: 'Rain', icon: '☂', dry: 0, blurb: 'Rain waters every bed for free!' },
  heatwave: { name: 'Heatwave', icon: '≋', dry: 2, blurb: 'Scorching! Beds dry out fast today.' },
  frost: { name: 'Frost', icon: '❄', dry: 1, blurb: 'A freezing night. Tender crops may freeze.' },
};

/** Shop wares. */
export const SHOP = [
  { id: 'fertilizer', name: 'Fertilizer', cost: 15, blurb: 'Use on a plot: the crop jumps a whole day of growth.' },
  { id: 'scarecrow', name: 'Scarecrow', cost: 80, blurb: 'Guards one bed: no aphids ever land there.' },
  { id: 'bigcan', name: 'Big watering can', cost: 50, blurb: 'Holds 14 waters instead of 8. One only.' },
  { id: 'trowel', name: 'Golden trowel', cost: 40, blurb: 'Every harvest pays 2 coins extra. One only.' },
  { id: 'bed', name: 'Clear a wild bed', cost: 60, blurb: 'Clears the weeds off a locked bed. Six new plots.' },
];

export const FERTILIZER_COST = 15;
export const LADYBUG_BONUS = 10;
export const START_COINS = 40;
export const START_SEEDS = { radish: 6, lettuce: 4, carrot: 2, tomato: 0, pumpkin: 0, starberry: 0 };

export const PALETTE = {
  sky: '#aee3f5',
  panel: '#fff8e7',
  panelEdge: '#d9c9a3',
  ink: '#3a2f22',
  muted: '#8a7a5f',
  soil: '#6b4a2f',
  soilWet: '#4e3319',
  bedWood: '#a9804f',
  bedWoodDark: '#8a6a3e',
  path: '#e8d9b0',
  grass: '#8fce6e',
  water: '#5fb8e8',
  coin: '#f2c94c',
  star: '#f2a93c',
  good: '#3f9142',
  bad: '#c0392b',
  tool: '#f5ecd7',
  toolSel: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sprout-hollow.best';
export const MUTE_KEY = 'sprout-hollow.muted';
