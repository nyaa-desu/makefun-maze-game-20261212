// Wren and the Sunken Court — shared tuning: canvas layout, palette, and the
// numbers that govern lantern oil, movement, wardens and scoring. Every other
// module reads its constants from here so the whole game can be retuned in
// one place.

export const VIEW = {
  width: 1280,
  height: 800,
  // The play field is the left part of the canvas; the right strip is the
  // parchment panel that carries the filling-in map and the run counters.
  fieldWidth: 896,
  panelX: 896,
  panelWidth: 384,
  cell: 46, // pixels per maze cell in the world view
};

export const PALETTE = {
  abyss: '#07131c', // deepest background, beyond the lantern
  deepStone: '#0d2433',
  stone: '#17404f',
  stoneLight: '#21586a',
  stoneEdge: '#2e7387',
  floor: '#123240',
  floorAlt: '#163a4a',
  water: '#1b5f7a',
  waterShine: '#3fa7c4',
  gold: '#f2c14e',
  goldBright: '#ffe9a8',
  ember: '#ff9d45',
  parchment: '#e8d5a8',
  parchmentDark: '#cdb27e',
  ink: '#3a2c17',
  inkSoft: '#6b5432',
  chalk: '#f4f1e4',
  warden: '#cfd8dc',
  wardenCloak: '#5d6d7e',
  danger: '#e4572e',
  moss: '#4d908e',
};

export const FONTS = {
  display: 'Georgia, "Times New Roman", serif',
  body: 'Georgia, "Times New Roman", serif',
};

export const TUNING = {
  walkSpeed: 4.4, // cells per second
  sprintSpeed: 6.8,
  deepWaterSpeed: 0.62, // multiplier while wading
  staminaMax: 100,
  staminaDrain: 34, // per second of sprinting
  staminaRegen: 22,
  lanternRadius: 5.6, // cells; explored memory reaches a little further
  memoryRadius: 6.4,
  oilMax: 100,
  oilDrain: 0.55, // per second, dry stone
  oilDrainDeep: 2.1, // per second, wading deep water
  oilFlask: 34, // oil restored by one flask
  compassCost: 6, // oil burned by one compass pulse
  compassSeconds: 2.6,
  chalkStart: 8,
  wardenSpeed: 2.15, // cells per second on patrol
  wardenSight: 4.2, // cells
  wardenCatch: 0.55, // cells
  caughtOilPenalty: 18,
  sluicePeriod: 7, // seconds for a full open/close cycle
  sluiceClosedFor: 2.6,
};

/** Format seconds as m:ss.t — the run clock shown in the HUD and panels. */
export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${m}:${String(whole).padStart(2, '0')}.${tenth}`;
}

/** Lantern rating for a finished court: S/A/B/C against the level's par. */
export function ratingFor(level, seconds, deaths) {
  const ratio = seconds / level.par;
  if (ratio <= 0.75 && deaths === 0) return 'S';
  if (ratio <= 1.0) return 'A';
  if (ratio <= 1.5) return 'B';
  return 'C';
}
