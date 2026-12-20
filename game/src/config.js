// Emberfall Seaplane — shared tuning. The logical field is 1280x720 whatever
// the window size; the renderer letterboxes it, so screenshots and play agree.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step: sixty updates a second at any display rate. */
export const STEP = 1 / 60;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score survives between visits (this browser only). */
export const BEST_KEY = 'emberfall-seaplane.best';

/**
 * The three sorties in flying order. `fires` counts the wildfire fronts,
 * `night` blends the sky from dawn gold (0) to full night (1), and `wind`
 * is the crosswind strength that shoves the plane sideways.
 */
export const SORTIES = [
  {
    name: 'Sortie 1 · Dawn Scoop',
    fires: 3,
    fuel: 1,
    wind: 0,
    night: 0.15,
    reignite: false,
    brief: 'Skim the lake, fill the tank, douse three fire fronts.',
  },
  {
    name: 'Sortie 2 · Crosswind Ridge',
    fires: 4,
    fuel: 0.72,
    wind: 0.55,
    night: 0.45,
    reignite: false,
    brief: 'Gusts over the ridge, smoke columns, fuel runs tight.',
  },
  {
    name: 'Sortie 3 · Night Emberfall',
    fires: 5,
    fuel: 0.85,
    wind: 0.25,
    night: 1,
    reignite: true,
    brief: 'Embers reignite. Douse five fronts, then land on the lit runway.',
  },
];

/** Course layout in metres from the start of a sortie. */
export const COURSE = {
  firstLake: 500,
  lakeLength: 900,
  fireGap: 2600,
  townAfterLastFire: 1800,
  runwayAfterTown: 1400,
};

/** Flight model numbers the world and the HUD both read. */
export const PLANE = {
  minSpeed: 62, // knots, below this the wing stalls and the nose drops
  maxSpeed: 168,
  cruiseThrottle: 0.62,
  maxAlt: 620, // metres
  scoopAlt: 26, // metres: at or under this over water the scoops bite
  dropWindow: 520, // metres ahead of a front where a drop can still land on it
  tankFillSeconds: 2.6,
  curtainSeconds: 1.2,
};

export const PALETTE = {
  hullRed: '#d92b20',
  wingWhite: '#f5f2ea',
  water: '#3fa9e0',
  flameCore: '#ffd23f',
  flameEdge: '#f06414',
  pine: '#1d4630',
  panel: 'rgba(10, 16, 26, 0.72)',
  text: '#f2f5f9',
  muted: '#a7b4c4',
  warn: '#ff5347',
};
