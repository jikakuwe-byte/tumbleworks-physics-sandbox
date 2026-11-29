// Tumbleworks — a physics sandbox. The game object owns the world, the
// tools, the toolbar and the loop; shots.js stages its screenshot scenes.

import { BOMB_FUSE, BOMB_IMPULSE, BOMB_RADIUS, FIELD, GRAVITY, STEP } from './config.js';
import { addBody, bodyAt, clearBodies, createWorld, nearestParticle, removeBody, stepWorld } from './physics.js';
import {
  makeBall,
  makeBomb,
  makeBouncyBall,
  makeCrate,
  makeHeavyBall,
  makePlank,
  makeSteelBall,
  makeWheel,
} from './shapes.js';
import { MODES, challengeProgress, stageMode } from './challenges.js';
import { createInput, TOOLS } from './input.js';
import { drawScene } from './render.js';
import { boom, chime, click, pop, setMuted, snap, thock } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  world: createWorld(),
  effects: [],
  mode: 'free',
  paused: false,
  titleScreen: true,
  banner: null,
  grab: null,
  plankDrag: null,
  preview: null,
  shake: 0,
  partsPlaced: 0,
  snaps: 0,
  time: 0,
  shotMode: false,
  won: false,
};

function resetEffects() {
  game.effects = [];
}
game.resetEffects = resetEffects;
game.clearBodies = () => clearBodies(game.world);

/** One simulation step: the grab pull, the world, then bombs and feedback. */
game.stepOnce = function stepOnce() {
  const { world } = game;
  if (game.grab) {
    const p = game.grab.p;
    const mx = game.grab.x;
    const my = game.grab.y;
    const mvx = mx - game.grab.lx;
    const mvy = my - game.grab.ly;
    p.x += (mx - p.x) * 0.6;
    p.y += (my - p.y) * 0.6;
    p.px = p.x - mvx;
    p.py = p.y - mvy;
    game.grab.lx = mx;
    game.grab.ly = my;
  }
  stepWorld(world, STEP);
  // Bombs: burn the fuse, then go off.
  const goingOff = [];
  for (const b of world.bodies) {
    if (b.kind !== 'bomb') continue;
    b.fuse -= STEP;
    if (b.fuse <= 0) goingOff.push(b);
  }
  for (const b of goingOff) explodeBomb(b);
  // Sound and dust for the hard hits.
  let loudest = 0;
  for (const hit of world.impacts) {
    if (hit.strength > loudest) loudest = hit.strength;
    if (hit.strength > 160) {
      game.effects.push({ kind: 'dust', x: hit.x, y: hit.y, t: 0, life: 0.5, size: 10 + hit.strength / 40 });
    }
  }
  if (loudest > 90) thock(Math.min(1, loudest / 600));
  // Snapped joints: a crack and a few wood chips.
  for (const br of world.breaks) {
    game.snaps += 1;
    snap();
    for (let i = 0; i < 4; i += 1) {
      game.effects.push({
        kind: 'chip',
        x: br.x, y: br.y,
        vx: (Math.random() - 0.5) * 260,
        vy: -40 - Math.random() * 140,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 10,
        size: 8 + Math.random() * 8,
        color: '#b3853f',
        t: 0, life: 0.8,
      });
    }
  }
  // Challenge progress.
  if (!game.won && (game.mode === 'bridge' || game.mode === 'topple')) {
    const { progress, done } = challengeProgress(world);
    if (done) {
      game.won = true;
      chime();
      const sensor = world.sensors[0];
      const cx = game.mode === 'bridge' && sensor ? sensor.x : 210;
      const cy = game.mode === 'bridge' && sensor ? sensor.y - 40 : 480;
      burstConfetti(cx, cy);
      game.banner = {
        title: game.mode === 'bridge' ? 'CHALLENGE COMPLETE!' : 'TOWER TOPPLED!',
        sub:
          game.mode === 'bridge'
            ? 'The marble rolled across your bridge and onto the golden pad.'
            : 'Every crate is off the shelf. Beautiful chaos.',
        hint: 'Click anywhere to keep playing',
      };
    }
  }
};

function burstConfetti(x, y) {
  const colors = ['#e2574c', '#f2c94c', '#4fc3f7', '#7bc96f', '#b388eb'];
  for (let i = 0; i < 90; i += 1) {
    game.effects.push({
      kind: 'confetti',
      x: x + (Math.random() - 0.5) * 120,
      y: y + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 320,
      vy: -60 - Math.random() * 260,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 12,
      size: 8 + Math.random() * 8,
      color: colors[i % colors.length],
      t: 0, life: 1.8,
    });
  }
}

function explodeBomb(body) {
  const p = body.particles[0];
  const cx = p.x;
  const cy = p.y;
  for (const q of game.world.particles) {
    if (q === p) continue;
    const dx = q.x - cx;
    const dy = q.y - cy;
    const d = Math.hypot(dx, dy);
    if (d > BOMB_RADIUS || d < 0.001) continue;
    const falloff = 1 - d / BOMB_RADIUS;
    const dv = BOMB_IMPULSE * falloff;
    q.px -= (dx / d) * dv * STEP;
    q.py -= (dy / d) * dv * STEP;
  }
  game.effects.push({ kind: 'boom', x: cx, y: cy, t: 0, life: 0.45, size: 70 });
  for (let i = 0; i < 10; i += 1) {
    game.effects.push({
      kind: 'chip',
      x: cx, y: cy,
      vx: (Math.random() - 0.5) * 500,
      vy: -Math.random() * 300,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14,
      size: 6 + Math.random() * 8,
      color: '#2b2f36',
      t: 0, life: 0.9,
    });
  }
  game.shake = 9;
  boom();
  removeBody(game.world, body);
}

function updateEffects(dt) {
  for (const e of game.effects) {
    e.t += dt;
    if (e.vx !== undefined) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.kind === 'confetti' || e.kind === 'chip') e.vy += 420 * dt;
      if (e.vr !== undefined) e.rot += e.vr * dt;
    }
  }
  game.effects = game.effects.filter((e) => e.t < e.life);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
}

// ---- view: canvas sizing and logical coordinates ----

let view = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const scale = Math.min(w / FIELD.width, h / FIELD.height);
  view = { scale: scale * dpr, ox: (w * dpr - FIELD.width * scale * dpr) / 2, oy: (h * dpr - FIELD.height * scale * dpr) / 2, w: w * dpr, h: h * dpr };
}
window.addEventListener('resize', resize);
resize();

function toLogical(cx, cy) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  return {
    x: (cx * dpr - view.ox) / view.scale,
    y: (cy * dpr - view.oy) / view.scale,
  };
}

// ---- toolbar and HUD (DOM) ----

const toolbar = document.getElementById('toolbar');
const hudText = document.getElementById('hud-text');
const hudProgress = document.getElementById('hud-progress');
const hudControls = document.getElementById('hud-controls');
const hudParts = document.getElementById('hud-parts');

const toolButtons = new Map();
for (const tool of TOOLS) {
  const button = document.createElement('button');
  button.className = 'tool';
  button.textContent = tool.name;
  button.title = `${tool.name} (key ${tool.key})`;
  button.addEventListener('click', () => {
    input.setTool(tool.id);
    click();
  });
  toolbar.appendChild(button);
  toolButtons.set(tool.id, button);
}

function markTool(tool) {
  for (const [id, button] of toolButtons) button.classList.toggle('active', id === tool);
}

const modeButtons = new Map();
for (const mode of MODES) {
  const button = document.createElement('button');
  button.className = 'mode';
  button.textContent = mode.name;
  button.addEventListener('click', () => {
    setMode(mode.id);
    click();
  });
  toolbar.appendChild(button);
  modeButtons.set(mode.id, button);
}

const pauseButton = document.createElement('button');
pauseButton.className = 'action';
pauseButton.textContent = 'Pause';
pauseButton.addEventListener('click', () => {
  game.paused = !game.paused;
  pauseButton.textContent = game.paused ? 'Resume' : 'Pause';
  click();
});
toolbar.appendChild(pauseButton);

const clearButton = document.createElement('button');
clearButton.className = 'action';
clearButton.textContent = 'Clear';
clearButton.addEventListener('click', () => {
  restage();
  click();
});
toolbar.appendChild(clearButton);

const soundButton = document.createElement('button');
soundButton.className = 'action';
soundButton.textContent = 'Sound: on';
let mutedState = false;
function toggleMute() {
  mutedState = !mutedState;
  setMuted(mutedState);
  soundButton.textContent = mutedState ? 'Sound: off' : 'Sound: on';
}
soundButton.addEventListener('click', () => {
  toggleMute();
  click();
});
hudControls.appendChild(soundButton);

const gravityLabel = document.createElement('label');
gravityLabel.className = 'gravity';
gravityLabel.textContent = 'Gravity ';
const gravitySlider = document.createElement('input');
gravitySlider.type = 'range';
gravitySlider.min = '0';
gravitySlider.max = '200';
gravitySlider.value = '100';
gravitySlider.addEventListener('input', () => {
  game.world.gravity = (GRAVITY * Number(gravitySlider.value)) / 100;
});
gravityLabel.appendChild(gravitySlider);
hudControls.appendChild(gravityLabel);

function setMode(mode) {
  game.mode = mode;
  game.won = false;
  game.banner = null;
  game.titleScreen = false;
  game.paused = false;
  pauseButton.textContent = 'Pause';
  stageMode(game.world, mode, Math.random);
  for (const [id, button] of modeButtons) button.classList.toggle('active', id === mode);
}

function restage() {
  game.won = false;
  game.banner = null;
  stageMode(game.world, game.mode, Math.random);
}

function updateHud() {
  const mode = MODES.find((m) => m.id === game.mode);
  let progress = 0;
  if (game.mode === 'bridge' || game.mode === 'topple') {
    progress = challengeProgress(game.world).progress;
  }
  hudText.textContent = `${mode.name} — ${mode.hint}`;
  hudProgress.style.width = `${Math.round(progress * 100)}%`;
  hudParts.textContent = game.won ? '★ Challenge won!' : `Parts: ${game.world.bodies.length} · Snaps: ${game.snaps}`;
}

// ---- pointer actions ----

function spawnBody(kind, x, y) {
  const cy = Math.min(y, FIELD.groundY - 24);
  const cx = Math.max(30, Math.min(FIELD.width - 30, x));
  let body = null;
  if (kind === 'ball') body = makeBall(cx, cy, 22);
  else if (kind === 'bouncy') body = makeBouncyBall(cx, cy);
  else if (kind === 'crate') body = makeCrate(cx, cy, 56, (Math.random() - 0.5) * 0.2);
  else if (kind === 'wheel') body = makeWheel(cx, cy, 26);
  else if (kind === 'bomb') body = makeBomb(cx, cy, BOMB_FUSE);
  else if (kind === 'heavy') body = makeHeavyBall(cx, cy);
  else if (kind === 'steel') body = makeSteelBall(cx, cy);
  if (!body) return;
  addBody(game.world, body);
  game.partsPlaced += 1;
  pop();
  game.effects.push({ kind: 'dust', x: cx, y: cy, t: 0, life: 0.4, size: 14 });
}

const input = createInput(canvas, toLogical, {
  onToolChange: (tool) => markTool(tool),
  pointerDown(tool, x, y) {
    if (game.titleScreen) {
      game.titleScreen = false;
      click();
      return;
    }
    if (game.banner) {
      game.banner = null;
      click();
      return;
    }
    if (tool === 'grab') {
      const p = nearestParticle(game.world, x, y, 60);
      if (p) game.grab = { p, x, y, lx: x, ly: y };
    } else if (tool === 'plank') {
      game.plankDrag = { x1: x, y1: y, x2: x, y2: y };
    } else if (tool === 'pin') {
      const p = nearestParticle(game.world, x, y, 40);
      if (p) {
        p.pinned = !p.pinned;
        if (p.pinned) {
          p.invMass = 0;
          p.px = p.x;
          p.py = p.y;
        } else {
          p.invMass = p.baseInvMass;
        }
        click();
      }
    } else if (tool === 'erase') {
      const body = bodyAt(game.world, x, y);
      if (body) {
        const cx = body.particles.reduce((s, p) => s + p.x, 0) / body.particles.length;
        const cy = body.particles.reduce((s, p) => s + p.y, 0) / body.particles.length;
        removeBody(game.world, body);
        snap();
        game.effects.push({ kind: 'dust', x: cx, y: cy, t: 0, life: 0.4, size: 18 });
      }
    } else {
      spawnBody(tool, x, y);
    }
  },
  pointerMove(x, y, down) {
    if (game.grab) {
      game.grab.x = x;
      game.grab.y = y;
    }
    if (game.plankDrag && down) {
      const dx = x - game.plankDrag.x1;
      const dy = y - game.plankDrag.y1;
      const len = Math.hypot(dx, dy);
      const clamped = Math.max(40, Math.min(240, len));
      const scale = len === 0 ? 0 : clamped / len;
      game.plankDrag.x2 = game.plankDrag.x1 + dx * scale;
      game.plankDrag.y2 = game.plankDrag.y1 + dy * scale;
      game.preview = {
        x1: game.plankDrag.x1,
        y1: game.plankDrag.y1,
        x2: game.plankDrag.x2,
        y2: game.plankDrag.y2,
        len: clamped,
      };
    }
  },
  pointerUp(x, y) {
    if (game.grab) game.grab = null;
    if (game.plankDrag) {
      const { x1, y1, x2, y2 } = game.plankDrag;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len >= 40) {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const body = makePlank((x1 + x2) / 2, (y1 + y2) / 2, len, angle);
        addBody(game.world, body);
        game.partsPlaced += 1;
        pop();
      }
      game.plankDrag = null;
      game.preview = null;
    }
  },
  keyPause() {
    game.paused = !game.paused;
    pauseButton.textContent = game.paused ? 'Resume' : 'Pause';
  },
  keyClear() {
    restage();
  },
  keyReset() {
    restage();
  },
  keyMute() {
    toggleMute();
  },
});

// ---- boot ----

markTool('grab');
for (const [id, button] of modeButtons) button.classList.toggle('active', id === 'free');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.shotMode = true;
  const seed = Number(params.get('seed') || '1');
  const staged = stageShot(shot, game, seed);
  game.titleScreen = staged.titleScreen;
  game.banner = staged.banner;
  game.paused = true; // hold the staged moment for the screenshot
} else {
  stageMode(game.world, 'free', Math.random);
}

let last = performance.now();
let acc = 0;
let hudTimer = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!game.shotMode) {
    game.time += dt;
    if (!game.paused && !game.titleScreen) {
      acc += dt;
      while (acc >= STEP) {
        game.stepOnce();
        acc -= STEP;
      }
    }
    updateEffects(dt);
  }
  // Render in logical coordinates, letterboxed.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  drawScene(ctx, {
    world: game.world,
    effects: game.effects,
    time: game.time,
    titleScreen: game.titleScreen,
    banner: game.banner,
    grab: game.grab ? { x: game.grab.x, y: game.grab.y, px: game.grab.p.x, py: game.grab.p.y } : null,
    preview: game.preview,
  });
  hudTimer += dt;
  if (hudTimer > 0.2) {
    hudTimer = 0;
    updateHud();
  }
}

updateHud();
requestAnimationFrame(frame);
