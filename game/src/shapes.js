// Body factories: every thing the player can spawn, built from the
// physics engine's particles and constraints. A body also knows how to
// answer "does this point hit me" (for the erase tool) and how it looks.

import { CRATE_BREAK_STRAIN, PLANK_BREAK_STRAIN } from './config.js';
import { makeConstraint, makeParticle } from './physics.js';

let nextId = 1;

function baseBody(kind, particles, constraints) {
  const body = {
    id: nextId,
    kind,
    particles,
    constraints,
    age: 0,
    contains: () => false,
  };
  nextId += 1;
  return body;
}

function pointInQuad(px, py, corners) {
  const [p0, p1, p3] = [corners[0], corners[1], corners[3]];
  const e1x = p1.x - p0.x;
  const e1y = p1.y - p0.y;
  const e2x = p3.x - p0.x;
  const e2y = p3.y - p0.y;
  const d = e1x * e2y - e1y * e2x;
  if (Math.abs(d) < 0.0001) return false;
  const rx = px - p0.x;
  const ry = py - p0.y;
  const u = (rx * e2y - ry * e2x) / d;
  const v = (e1x * ry - e1y * rx) / d;
  return u >= -0.05 && u <= 1.05 && v >= -0.05 && v <= 1.05;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function makeBall(x, y, r = 22, opts = {}) {
  const p = makeParticle(x, y, r, opts.invMass ?? 0.25, {
    restitution: opts.restitution ?? 0.55,
    friction: opts.friction ?? 0.02,
  });
  const body = baseBody(opts.kind ?? 'ball', [p], []);
  body.radius = r;
  body.contains = (px, py) => Math.hypot(px - p.x, py - p.y) <= r + 2;
  return body;
}

export function makeBouncyBall(x, y) {
  return makeBall(x, y, 20, { kind: 'bouncy', invMass: 0.33, restitution: 0.85, friction: 0.01 });
}

export function makeSteelBall(x, y) {
  return makeBall(x, y, 20, { kind: 'steel', invMass: 0.125, restitution: 0.25, friction: 0.01 });
}

export function makeHeavyBall(x, y) {
  return makeBall(x, y, 30, { kind: 'heavy', invMass: 0.04, restitution: 0.15, friction: 0.02 });
}

export function makeMarble(x, y) {
  const body = makeBall(x, y, 14, { kind: 'marble', invMass: 0.33, restitution: 0.4, friction: 0.005 });
  body.isMarble = true;
  return body;
}

export function makeCrate(x, y, size = 56, angle = 0) {
  const h = size / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const offsets = [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
  const particles = offsets.map(([ox, oy]) =>
    makeParticle(x + ox * cos - oy * sin, y + ox * sin + oy * cos, 7, 0.5, {
      restitution: 0.2,
      friction: 0.08,
      contactR: 4,
    }),
  );
  const constraints = [];
  // The edges are capsules as thick as the corner particles, so a ball
  // riding a crate sits flush with its corners instead of tripping on them.
  const link = (a, b, breakStrain) => constraints.push(makeConstraint(particles[a], particles[b], 1, breakStrain, 7));
  link(0, 1, CRATE_BREAK_STRAIN);
  link(1, 2, CRATE_BREAK_STRAIN);
  link(2, 3, CRATE_BREAK_STRAIN);
  link(3, 0, CRATE_BREAK_STRAIN);
  link(0, 2, CRATE_BREAK_STRAIN);
  link(1, 3, CRATE_BREAK_STRAIN);
  const body = baseBody('crate', particles, constraints);
  body.size = size;
  body.contains = (px, py) => pointInQuad(px, py, particles);
  return body;
}

export function makePlank(x, y, length = 120, angle = 0) {
  const half = length / 2;
  const dx = Math.cos(angle) * half;
  const dy = Math.sin(angle) * half;
  const a = makeParticle(x - dx, y - dy, 6, 0.667, { restitution: 0.25, friction: 0.1 });
  const b = makeParticle(x + dx, y + dy, 6, 0.667, { restitution: 0.25, friction: 0.1 });
  // The edge is a capsule the plank's half-thickness thick: a ball riding
  // the plank sits flush with its end joints.
  const constraints = [makeConstraint(a, b, 1, PLANK_BREAK_STRAIN, 6)];
  const body = baseBody('plank', [a, b], constraints);
  body.length = length;
  body.contains = (px, py) => distToSegment(px, py, a.x, a.y, b.x, b.y) <= 14;
  return body;
}

export function makeWheel(x, y, r = 26) {
  const hub = makeParticle(x, y, 6, 0.5, { restitution: 0.3, friction: 0.01 });
  const rim = [];
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    rim.push(
      makeParticle(x + Math.cos(a) * r, y + Math.sin(a) * r, 6, 1.25, {
        restitution: 0.3,
        friction: 0.01,
      }),
    );
  }
  const constraints = [];
  for (let i = 0; i < n; i += 1) {
    constraints.push(makeConstraint(hub, rim[i], 1, null, 3));
    // The rim is a capsule as thick as its joints, so the wheel rolls
    // smooth instead of rattling over its own spokes.
    constraints.push(makeConstraint(rim[i], rim[(i + 1) % n], 1, null, 6));
  }
  const body = baseBody('wheel', [hub, ...rim], constraints);
  body.radius = r;
  body.hub = hub;
  body.contains = (px, py) => Math.hypot(px - hub.x, py - hub.y) <= r + 4;
  return body;
}

export function makeBomb(x, y, fuse = 2.6) {
  const p = makeParticle(x, y, 20, 0.33, { restitution: 0.3, friction: 0.05 });
  const body = baseBody('bomb', [p], []);
  body.radius = 20;
  body.fuse = fuse;
  body.contains = (px, py) => Math.hypot(px - p.x, py - p.y) <= 22;
  return body;
}
