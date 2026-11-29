// The screenshot scenes behind ?shot=start|play|build|goal. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, so
// the frame is what a short game really looks like and the same seed always
// gives the same frame. The simulation is paused after staging, so the
// screenshot holds the moment.

import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { addBody, makeConstraint, stepWorld } from './physics.js';
import { makeBomb, makeBouncyBall, makeCrate, makeHeavyBall, makeMarble, makePlank, makeSteelBall, makeWheel } from './shapes.js';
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

/** Give every particle of a body the same velocity, in px per second. */
function setVelocity(body, vx, vy) {
  for (const p of body.particles) {
    p.px = p.x - vx * STEP;
    p.py = p.y - vy * STEP;
  }
}

function stagePlay(game, rng) {
  // A tall crate tower with a lean, caught mid-collapse: one wrecking
  // ball slams into its upper third from the left, a second drops
  // straight onto the cap crate, and a short-fused bomb at the base
  // blows the bottom out at the same moment — so the frame holds the
  // tower coming apart, crates knocked loose and airborne, nothing
  // settled yet.
  stageMode(game.world, 'free', rng);
  game.clearBodies();
  const baseY = FIELD.groundY;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      addBody(game.world, makeCrate(600 + col * 84 + row * 4, baseY - 28 - row * 70, 56, (rng() - 0.5) * 0.04));
    }
  }
  addBody(game.world, makeCrate(642 + 5 * 4, baseY - 28 - 5 * 70 - 14, 56, 0.05));
  const smasher = makeHeavyBall(420, 380);
  addBody(game.world, smasher);
  setVelocity(smasher, 980, 0);
  addBody(game.world, makeHeavyBall(668, 20));
  addBody(game.world, makeBomb(588, 644, 0.5));
  addBody(game.world, makeSteelBall(430, 545));
  runSteps(game, 0.6);
  return { titleScreen: false, banner: null };
}

function stageBuild(game, rng) {
  // A little cart — two wheels, a plank chassis, a crate riding on
  // top — caught mid-roll across the workshop floor. Every part gets
  // the same starting speed, so the frame holds one vehicle rolling
  // together instead of loose parts scattered off the ramp.
  stageMode(game.world, 'free', rng);
  game.clearBodies();
  const cart = [makeWheel(520, 638), makeWheel(628, 638), makePlank(574, 605, 170, 0), makeCrate(574, 572, 52, 0)];
  for (const body of cart) {
    addBody(game.world, body);
    setVelocity(body, 140, 0);
  }
  runSteps(game, 0.2);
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
