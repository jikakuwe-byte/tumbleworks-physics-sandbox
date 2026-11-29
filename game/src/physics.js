// A small verlet rigid-body toy engine: particles, distance constraints
// that can snap under strain, circles, and static segments. No dependencies.
//
// A body is a few particles held together by stiff constraints: a ball is
// one particle, a plank two, a crate four with diagonals, a wheel a hub with
// a rim. That is enough for stacking, rolling, bridges that sag, and towers
// that fall apart when they are hit hard.

import { GRAVITY, SOLVER_ITERATIONS, STEP } from './config.js';

export function makeParticle(x, y, r, invMass, opts = {}) {
  return {
    x, y, px: x, py: y, r,
    // The radius other particles collide with. A crate corner's drawn
    // circle is 7px, but its contact circle is 4px: two stacked crates'
    // corners are 14px apart at rest, so a 7px contact circle would make
    // them overlap and shove each other sideways off the pile.
    contactR: opts.contactR ?? r,
    invMass,
    baseInvMass: invMass,
    restitution: opts.restitution ?? 0.25,
    friction: opts.friction ?? 0.04,
    pinned: false,
    body: null,
  };
}

export function makeConstraint(a, b, stiffness = 1, breakStrain = null, edgeR = 0) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy) || 0.0001, stiffness, breakStrain, edgeR, alive: true };
}

/** Translate a particle's whole body by (dx, dy), current and previous
 * positions alike, so the move is a pure position correction and adds no
 * velocity. A contact that pushes one corner of a crate would otherwise
 * squash the crate, and the solver — restoring the shape — turns that
 * squash into upward velocity, launching the crate off the pile. Pinned
 * particles (invMass 0) stay put, so a pinned plank pivots instead. */
function pushBody(p, dx, dy) {
  const body = p.body;
  if (!body) {
    p.x += dx;
    p.y += dy;
    p.px += dx;
    p.py += dy;
    return;
  }
  for (const q of body.particles) {
    if (q.invMass === 0) continue;
    q.x += dx;
    q.y += dy;
    q.px += dx;
    q.py += dy;
  }
}

/** Bring a particle's whole body to a dead stop (zero velocity). A resting
 * contact that only ever sees tiny velocities is a body at rest, not a
 * body sliding: stopping it kills the slow rocking a stack of crates
 * builds up on its own, which would otherwise walk the tower apart
 * after a few seconds. Fast bodies are never stopped — only the creep. */
function stopBody(p) {
  const body = p.body;
  if (!body) {
    p.px = p.x;
    p.py = p.y;
    return;
  }
  for (const q of body.particles) {
    if (q.invMass === 0) continue;
    q.px = q.x;
    q.py = q.y;
  }
}

export function createWorld() {
  return {
    particles: [],
    constraints: [],
    statics: [], // { x1, y1, x2, y2, kind } — floor, walls, ramp, shelf, bucket
    bodies: [],
    sensors: [], // { x, y, r, id } — goal regions
    gravity: GRAVITY,
    damping: 0.999,
    wind: 0,
    impacts: [], // { x, y, strength } — filled by step, read by sound and effects
    breaks: [], // { x, y } — constraints that snapped this step
    time: 0,
  };
}

export function addBody(world, body) {
  for (const p of body.particles) {
    p.body = body;
    world.particles.push(p);
  }
  for (const c of body.constraints) {
    c.body = body;
    world.constraints.push(c);
  }
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  const dead = new Set(body.particles);
  world.particles = world.particles.filter((p) => !dead.has(p));
  world.constraints = world.constraints.filter((c) => c.a.body !== body && c.b.body !== body);
  world.bodies = world.bodies.filter((b) => b !== body);
}

export function clearBodies(world) {
  world.particles = [];
  world.constraints = [];
  world.bodies = [];
  world.impacts = [];
  world.breaks = [];
}

/** The particle nearest (x, y) within maxDist, or null. */
export function nearestParticle(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of world.particles) {
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy) + p.r * 0.4;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The body whose shape contains (x, y), or null. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (typeof body.contains === 'function' && body.contains(x, y)) return body;
  }
  return null;
}

function integrate(world, dt) {
  const g = world.gravity * dt * dt;
  const w = world.wind * dt * dt;
  for (const p of world.particles) {
    if (p.invMass === 0) continue;
    const vx = (p.x - p.px) * world.damping;
    const vy = (p.y - p.py) * world.damping;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + w;
    p.y += vy + g;
  }
}

function solveConstraints(world) {
  for (const c of world.constraints) {
    if (!c.alive) continue;
    const { a, b } = c;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const strain = Math.abs(dist - c.rest) / c.rest;
    if (c.breakStrain !== null && strain > c.breakStrain) {
      c.alive = false;
      world.breaks.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      continue;
    }
    const diff = ((dist - c.rest) / dist) * c.stiffness;
    const wSum = a.invMass + b.invMass;
    if (wSum === 0) continue;
    const fa = (a.invMass / wSum) * diff;
    const fb = (b.invMass / wSum) * diff;
    a.x += dx * fa;
    a.y += dy * fa;
    b.x -= dx * fb;
    b.y -= dy * fb;
  }
  // Drop snapped constraints so they stop being solved.
  if (world.breaks.length > 0) {
    world.constraints = world.constraints.filter((c) => c.alive);
  }
}

/** Push particle p out of static segment s; returns impact speed or 0.
 * `extraR` thickens the segment into a capsule (a plank's edge has the
 * plank's half-thickness, so a ball riding it sits flush with its joints
 * instead of tripping over them). The push is one-sided on purpose: the
 * edge is a line, not a body — pushing its endpoints too lets a contact
 * and the solver pump energy into each other and launch stacked crates.
 * The particle itself is pushed as a whole body (see pushBody), so a
 * crate is lifted as one rigid box instead of being squashed.
 * Friction is a real deceleration (mu * gravity, applied for one step),
 * not a per-iteration velocity tax: a ball must keep rolling, or no
 * bridge challenge could ever be won. `applyFriction` is true on the
 * first solver pass only. */
function collideSegment(p, s, applyFriction, extraR = 0) {
  if (s.top) {
    // A one-sided horizontal platform (floor, shelf, pit floor): solid from
    // above only. Any particle whose circle touches the line is pushed back
    // up, however fast it arrived — a wrecking ball can never tunnel
    // through the floor, and a ball under the shelf passes under it freely.
    // The push translates the particle's whole body, so a crate resting on
    // the floor is not squashed flat by its own bottom corners and then
    // launched by its solver restoring the shape.
    const x0 = Math.min(s.x1, s.x2) - p.r;
    const x1 = Math.max(s.x1, s.x2) + p.r;
    if (p.x < x0 || p.x > x1) return 0;
    if (p.y + p.r < s.y1 || p.y - p.r > s.y1 + 8) return 0;
    const penetration = p.y + p.r - s.y1;
    if (penetration <= 0) return 0;
    pushBody(p, 0, -penetration);
    let vx = p.x - p.px;
    let vy = p.y - p.py;
    const impact = vy > 0 ? vy / STEP : 0;
    if (vy > 0) vy = -vy * p.restitution;
    if (applyFriction) {
      const decel = p.friction * GRAVITY * STEP * STEP; // px/step lost this step
      const drop = Math.min(Math.abs(vx), decel);
      vx -= Math.sign(vx) * drop;
    }
    // A body barely moving on its support is at rest: stop it outright,
    // or the stack it belongs to rocks itself apart over a few seconds.
    if (Math.abs(vx) < 0.15 && Math.abs(vy) < 0.15) {
      stopBody(p);
      vx = 0;
      vy = 0;
    }
    p.px = p.x - vx;
    p.py = p.y - vy;
    return impact;
  }
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  const lenSq = dx * dx + dy * dy || 1;
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = s.x1 + dx * t;
  const cy = s.y1 + dy * t;
  let nx = p.x - cx;
  let ny = p.y - cy;
  let dist = Math.hypot(nx, ny);
  const radius = p.r + extraR;
  if (dist >= radius) return 0;
  // A particle past the end of an edge but mostly above or below it is
  // resting on the face of the box, not on its rounded corner: push it
  // perpendicular to the edge. The cap's diagonal shove would otherwise
  // walk a tower of exactly-stacked crates apart, one corner at a time.
  if (t === 0 || t === 1) {
    const len = Math.sqrt(lenSq);
    const ux = dx / len;
    const uy = dy / len;
    const along = (p.x - s.x1) * ux + (p.y - s.y1) * uy;
    const perp = (p.x - s.x1) * -uy + (p.y - s.y1) * ux;
    const beyond = along < 0 ? -along : along - len;
    if (Math.abs(perp) < radius && Math.abs(perp) > beyond) {
      const sgn = perp >= 0 ? 1 : -1;
      nx = -uy * sgn;
      ny = ux * sgn;
      dist = Math.abs(perp);
    }
  }
  if (dist < 0.5) {
    // Dead centre on the segment: push back the way it came (its previous
    // position), so a part stacked exactly on an edge is lifted, not fired
    // through it. At rest, prefer up for a flat edge, right for a steep one.
    const ox = p.px - cx;
    const oy = p.py - cy;
    const od = Math.hypot(ox, oy);
    if (od > 0.5) {
      nx = ox / od;
      ny = oy / od;
    } else if (Math.abs(dx) >= Math.abs(dy)) {
      nx = 0;
      ny = -1;
    } else {
      nx = 1;
      ny = 0;
    }
    dist = 0.5;
  } else {
    nx /= dist;
    ny /= dist;
  }
  // Gentle per pass: a deep overlap (two parts spawned touching) resolves
  // over the solver's passes instead of launching one of them. The push
  // translates the particle's whole body, so a crate is lifted as one
  // rigid box instead of being squashed and then launched by its own
  // solver restoring the shape.
  const push = Math.min(radius - dist, 3);
  pushBody(p, nx * push, ny * push);
  let vx = p.x - p.px;
  let vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  let impact = 0;
  if (vn < 0) {
    const rest = p.restitution;
    vx -= (1 + rest) * vn * nx;
    vy -= (1 + rest) * vn * ny;
    impact = -vn / STEP; // impact speed, px per second
  }
  if (applyFriction) {
    // Tangential velocity loses at most mu * g of speed per second.
    const tx = -ny;
    const ty = nx;
    const vt = vx * tx + vy * ty;
    const decel = p.friction * GRAVITY * STEP * STEP; // px/step lost this step
    const drop = Math.min(Math.abs(vt), decel);
    vx -= Math.sign(vt) * drop * tx;
    vy -= Math.sign(vt) * drop * ty;
  }
  // A body barely moving on its support is at rest: stop it outright,
  // or the stack it belongs to rocks itself apart over a few seconds.
  if (Math.abs(vx) < 0.15 && Math.abs(vy) < 0.15) {
    stopBody(p);
    vx = 0;
    vy = 0;
  }
  p.px = p.x - vx;
  p.py = p.y - vy;
  return impact;
}

function collideParticles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i += 1) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j += 1) {
      const b = ps[j];
      if (a.body === b.body) continue; // same body: its constraints hold it
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = (a.contactR ?? a.r) + (b.contactR ?? b.r);
      const dSq = dx * dx + dy * dy;
      if (dSq >= min * min || dSq === 0) continue;
      const dist = Math.sqrt(dSq);
      const nx = dx / dist;
      const ny = dy / dist;
      // Gentle per pass, like the segment push: spawned overlaps resolve
      // instead of launching.
      const overlap = Math.min(min - dist, 6);
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const fa = (a.invMass / wSum) * overlap;
      const fb = (b.invMass / wSum) * overlap;
      // Each body is translated as one rigid box, so two crates touching
      // do not squash each other and then get launched by their solvers.
      pushBody(a, -nx * fa, -ny * fa);
      pushBody(b, nx * fb, ny * fb);
      // Restitution on the approach speed, for a visible bounce.
      const avx = a.x - a.px;
      const avy = a.y - a.py;
      const bvx = b.x - b.px;
      const bvy = b.y - b.py;
      const approach = (bvx - avx) * nx + (bvy - avy) * ny;
      if (approach < 0) {
        const rest = Math.min(a.restitution, b.restitution);
        const impulse = (-(1 + rest) * approach) / wSum;
        a.px += nx * impulse * a.invMass;
        a.py += ny * impulse * a.invMass;
        b.px -= nx * impulse * b.invMass;
        b.py -= ny * impulse * b.invMass;
        const speed = -approach / STEP;
        if (speed > 60) {
          world.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: speed });
        }
      }
    }
  }
}

/**
 * A constraint is also a solid edge: a ball must be able to rest on a plank
 * or roll off a crate's side, not fall through the gap between its two end
 * particles. Particles never collide with their own body's edges.
 */
function collideConstraintEdges(world, applyFriction) {
  for (const c of world.constraints) {
    if (!c.alive) continue;
    const seg = { x1: c.a.x, y1: c.a.y, x2: c.b.x, y2: c.b.y };
    for (const p of world.particles) {
      if (p.invMass === 0 || p.body === c.body) continue;
      const impact = collideSegment(p, seg, applyFriction, c.edgeR ?? 0);
      if (impact > 60) {
        world.impacts.push({ x: p.x, y: p.y, strength: impact });
      }
    }
  }
}

/** One fixed step of the world, in three substeps: a fast part can never
 * jump clean over a segment in a single substep. */
export function stepWorld(world, dt = STEP) {
  world.impacts = [];
  world.breaks = [];
  const sub = 3;
  const sdt = dt / sub;
  for (let s = 0; s < sub; s += 1) {
    integrate(world, sdt);
    for (let iter = 0; iter < SOLVER_ITERATIONS; iter += 1) {
      solveConstraints(world);
      for (const p of world.particles) {
        if (p.invMass === 0) continue;
        for (const sg of world.statics) {
          const impact = collideSegment(p, sg, s === 0 && iter === 0);
          if (impact > 60) {
            world.impacts.push({ x: p.x, y: p.y, strength: impact });
          }
        }
      }
      collideParticles(world);
      collideConstraintEdges(world, s === 0 && iter === 0);
    }
  }
  world.time += dt;
}
