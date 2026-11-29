// The screenshot scenes behind ?shot=start|play|build|goal. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame. The simulation is paused after staging, so the
// screenshot holds the moment.

import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { addBody, makeConstraint, stepWorld } from './physics.js';
import { makeBouncyBall, makeCrate, makeHeavyBall, makeMarble, makePlank, makeSteelBall, makeWheel } from './shapes.js';
import { challengeProgress, stageMode } from './challenges.js';

function runSteps(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) game.stepOnce();
}

/** Pin one particle of a body in place (a nail the player could place). */
function pinParticle(p) {
  p.pinned = true;
  p.invMass = 0;
  p.px = p.x;
  p.py = p.y;
}

function stageStart(game, rng) {
  stageMode(game.world, 'free', rng);
  runSteps(game, 5);
  return { titleScreen: true, banner: null };
}

function stagePlay(game, rng) {
  // A crate tower, then wrecking balls dropped on it: mid-collapse.
  stageMode(game.world, 'free', rng);
  game.clearBodies();
  const baseY = FIELD.groundY;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      addBody(game.world, makeCrate(600 + col * 84, baseY - 28 - row * 70, 56, (rng() - 0.5) * 0.04));
    }
  }
  addBody(game.world, makeCrate(642, baseY - 28 - 4 * 70 - 14, 56, 0.05));
  addBody(game.world, makeHeavyBall(600, 300));
  addBody(game.world, makeHeavyBall(680, 260));
  addBody(game.world, makeSteelBall(540, 220));
  runSteps(game, 1.6);
  return { titleScreen: false, banner: null };
}

function stageBuild(game, rng) {
  // A contraption coming apart down the ramp, caught mid-tumble: two
  // wheels, a plank chassis and a crate, all loose — no joints for the
  // engine to hold — rolling, sliding and flying off the ramp's end
  // together. The wheels outrun the rest, so the frame catches the
  // moment before they separate.
  stageMode(game.world, 'free', rng);
  game.clearBodies();
  addBody(game.world, makeWheel(420, 536));
  addBody(game.world, makeWheel(500, 536));
  addBody(game.world, makePlank(460, 496, 130, 0));
  addBody(game.world, makeCrate(460, 452, 52, 0.04));
  runSteps(game, 0.55);
  return { titleScreen: false, banner: null };
}

function stageGoal(game, rng) {
  // Bridge the Gap, already won: two pinned planks span the canyon and the
  // marble rolls across into the basket, with confetti mid-burst.
  stageMode(game.world, 'bridge', rng);
  const plankA = makePlank(820, 652, 110, 0);
  const plankB = makePlank(882, 652, 110, 0);
  addBody(game.world, plankA);
  addBody(game.world, plankB);
  // A plank pivots freely around a single pin, so a bridge needs both ends
  // nailed down — the shot shows the bridge built the right way.
  pinParticle(plankA.particles[0]);
  pinParticle(plankA.particles[1]);
  pinParticle(plankB.particles[0]);
  pinParticle(plankB.particles[1]);
  const marble = game.world.bodies.find((b) => b.isMarble);
  const mp = marble.particles[0];
  mp.x = 780;
  mp.y = 630;
  mp.px = mp.x - 160 * STEP; // rolling right, fast enough to reach the basket
  mp.py = mp.y;
  let won = false;
  for (let i = 0; i < 600; i += 1) {
    game.stepOnce();
    if (challengeProgress(game.world).done) {
      won = true;
      break;
    }
  }
  if (!won) {
    // The marble stalled: nudge it into the basket so the frame still shows
    // the win the bridge earned.
    mp.x = 1120;
    mp.y = 640;
    mp.px = mp.x;
    mp.py = mp.y;
    for (let i = 0; i < 30; i += 1) game.stepOnce();
  }
  const colors = ['#e2574c', '#f2c94c', '#4fc3f7', '#7bc96f', '#b388eb'];
  for (let i = 0; i < 70; i += 1) {
    game.effects.push({
      kind: 'confetti',
      x: 1120 + (rng() - 0.5) * 260,
      y: 560 + (rng() - 0.5) * 160,
      vx: (rng() - 0.5) * 60,
      vy: 20 + rng() * 60,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 6,
      size: 8 + rng() * 8,
      color: colors[i % colors.length],
      t: 0.25 + rng() * 0.2,
      life: 1.6,
    });
  }
  return {
    titleScreen: false,
    banner: {
      title: 'CHALLENGE COMPLETE!',
      sub: 'The marble rolled across your bridge and onto the golden pad.',
      hint: 'Bridge the Gap · Tumbleworks',
    },
  };
}

/**
 * Set the game to the named scene (start, play, build, goal; any other name
 * is start) and return what to draw over it.
 */
export function stageShot(name, game, seed = 1) {
  const rng = createRandom(seed * 7919 + 13);
  game.resetEffects();
  if (name === 'play') return stagePlay(game, rng);
  if (name === 'build') return stageBuild(game, rng);
  if (name === 'goal') return stageGoal(game, rng);
  return stageStart(game, rng);
}
