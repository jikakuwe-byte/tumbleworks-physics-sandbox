// The workshop itself (its fixed wood and steel) and the three ways to
// play it: free play, a bridge challenge, and a topple challenge. Goals
// exist so a build can be broken, judged, and improved — not just dumped.

import { FIELD } from './config.js';
import { addBody, clearBodies } from './physics.js';
import { makeBall, makeBouncyBall, makeCrate, makeMarble, makePlank, makeSteelBall, makeWheel } from './shapes.js';

export const MODES = [
  { id: 'free', name: 'Free Play', hint: 'Build anything. Pin planks, stack crates, drop the heavy ball.' },
  { id: 'bridge', name: 'Bridge the Gap', hint: 'Build a bridge across the canyon, then fling the marble onto the golden pad.' },
  { id: 'topple', name: 'Topple the Tower', hint: 'Knock every crate off the shelf. Balls, bombs and gravity are all fair.' },
];

/** The fixed workshop: floor with a canyon pit, walls, shelf, ramp, basket. */
export function workshopStatics() {
  const g = FIELD.groundY;
  return [
    { x1: 0, y1: g, x2: 760, y2: g, kind: 'floor', top: true },
    { x1: 920, y1: g, x2: 1280, y2: g, kind: 'floor', top: true },
    { x1: 760, y1: g, x2: 760, y2: 712, kind: 'pit' },
    { x1: 760, y1: 712, x2: 920, y2: 712, kind: 'pit', top: true },
    { x1: 920, y1: 712, x2: 920, y2: g, kind: 'pit' },
    { x1: 0, y1: 0, x2: 0, y2: 720, kind: 'wall' },
    { x1: 1280, y1: 0, x2: 1280, y2: 720, kind: 'wall' },
    { x1: 60, y1: 520, x2: 360, y2: 520, kind: 'shelf', top: true },
    { x1: 380, y1: 540, x2: 540, y2: 600, kind: 'ramp' },
  ];
}

/** The goal sensor: the golden pad on the right ledge. */
export function goalSensor() {
  return { x: 1120, y: 628, r: 55, id: 'goal' };
}

/** The golden goal pad painted on the right ledge. */
export const GOAL_PAD = { x: 1060, y: FIELD.groundY, w: 120 };

/** The marble's start pad on the left floor. */
export const START_PAD = { x: 80, y: FIELD.groundY, w: 110 };

function stageFree(world, rng) {
  // A starter set, so the first frame already shows a workshop in use:
  // a crate pyramid (the top crate starts a capsule's width clear, so it
  // settles instead of launching), a ball, a plank lying flat, a bouncy
  // ball, a wheel and a steel ball on the right ledge.
  addBody(world, makeCrate(600, FIELD.groundY - 28, 56, 0));
  addBody(world, makeCrate(684, FIELD.groundY - 28, 56, 0));
  addBody(world, makeCrate(642, FIELD.groundY - 84 - 14, 56, 0.06));
  addBody(world, makeBall(280, FIELD.groundY - 22, 22));
  addBody(world, makePlank(180, FIELD.groundY - 6, 150, 0.05));
  addBody(world, makeBouncyBall(400, FIELD.groundY - 20));
  addBody(world, makeWheel(1010, FIELD.groundY - 26));
  addBody(world, makeSteelBall(1080, FIELD.groundY - 20));
}

function stageBridge(world, rng) {
  // Only the marble, on its start pad. The bridge is the player's job.
  const marble = makeMarble(START_PAD.x + 40, FIELD.groundY - 14);
  addBody(world, marble);
}

function stageTopple(world, rng) {
  // A 3x3 crate tower on the shelf, plus one ball to get the player started.
  const shelfY = 520;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      // No rotation or jitter: a crate stacked exactly on another must
      // sit squarely, or the caps of the edges below shove it sideways
      // and the tower walks itself apart.
      const x = 150 + col * 84;
      const y = shelfY - 28 - row * 70;
      addBody(world, makeCrate(x, y, 56, 0));
    }
  }
  addBody(world, makeSteelBall(700, FIELD.groundY - 20));
}

export function stageMode(world, mode, rng) {
  clearBodies(world);
  world.statics = workshopStatics();
  world.sensors = [goalSensor()];
  world.challenge = { mode, won: false, toppled: 0 };
  if (mode === 'bridge') stageBridge(world, rng);
  else if (mode === 'topple') stageTopple(world, rng);
  else stageFree(world, rng);
}

/** How far the current challenge has come: 0 to 1, plus whether it is won. */
export function challengeProgress(world) {
  const ch = world.challenge;
  if (!ch) return { progress: 0, done: false };
  if (ch.mode === 'bridge') {
    const marble = world.bodies.find((b) => b.isMarble);
    const sensor = world.sensors[0];
    if (!marble || !sensor) return { progress: 0, done: false };
    const p = marble.particles[0];
    const d = Math.hypot(p.x - sensor.x, p.y - sensor.y);
    if (d < sensor.r) return { progress: 1, done: true };
    return { progress: Math.max(0, 1 - d / 700), done: false };
  }
  if (ch.mode === 'topple') {
    let toppled = 0;
    let total = 0;
    for (const b of world.bodies) {
      if (b.kind !== 'crate') continue;
      total += 1;
      const cx = b.particles.reduce((s, p) => s + p.x, 0) / b.particles.length;
      const cy = b.particles.reduce((s, p) => s + p.y, 0) / b.particles.length;
      if (cy > 545 || cx < 40 || cx > 380) toppled += 1;
    }
    ch.toppled = toppled;
    return { progress: total === 0 ? 0 : toppled / total, done: total > 0 && toppled === total };
  }
  return { progress: 0, done: false };
}
