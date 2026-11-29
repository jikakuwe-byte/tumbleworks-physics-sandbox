// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Gravity, px per second squared. */
export const GRAVITY = 1500;

/** How many times constraints are relaxed per step. */
export const SOLVER_ITERATIONS = 4;

/** A constraint snaps when its strain passes this (planks) or never (crates). */
export const PLANK_BREAK_STRAIN = 0.28;
export const CRATE_BREAK_STRAIN = 0.6;

/** How hard a hit must be to make a sound or a dust puff. */
export const IMPACT_SOUND = 90;
export const IMPACT_DUST = 160;

/** Bomb fuse, seconds after it is spawned. */
export const BOMB_FUSE = 2.6;
/** Bomb blast radius in px and the impulse it gives. */
export const BOMB_RADIUS = 260;
export const BOMB_IMPULSE = 1500;

export const PALETTE = {
  wall: '#f3e5c8',
  wallShade: '#e8d5ae',
  pegboard: '#dcc491',
  floor: '#a9713f',
  floorDark: '#8a5a30',
  floorLine: '#7c4f2a',
  canyon: '#241a12',
  steel: '#5b6b7a',
  steelDark: '#42505e',
  ledge: '#6b7c8c',
  goal: '#e2574c',
  goalStripe: '#f6f1e3',
  ramp: '#c98f4e',
  rampEdge: '#a96f33',
  ball: '#e2574c',
  bouncy: '#f2c94c',
  steelBall: '#7d8ea3',
  heavyBall: '#3d4450',
  marble: '#f2b705',
  crate: '#c98f4e',
  crateDark: '#a96f33',
  plank: '#d9a860',
  plankDark: '#b3853f',
  wheel: '#3d4450',
  wheelHub: '#f2c94c',
  bomb: '#2b2f36',
  fuse: '#f2a03d',
  pin: '#e2574c',
  text: '#2b2f36',
  muted: '#6d5c40',
  panel: 'rgba(43, 47, 54, 0.88)',
  panelText: '#f6f1e3',
  accent: '#e2574c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
