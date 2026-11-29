// Everything the player sees: the workshop wall, the floor with its canyon,
// the shelf, the ramp and the basket, the bodies with their materials, and
// the effects that show force — dust, snaps, booms and confetti.

import { FIELD, FONT, PALETTE } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, time) {
  // Wall.
  const wall = ctx.createLinearGradient(0, 0, 0, 720);
  wall.addColorStop(0, '#f7ead0');
  wall.addColorStop(1, '#eed9b0');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Pegboard dots.
  ctx.fillStyle = PALETTE.pegboard;
  for (let x = 40; x < 1240; x += 46) {
    for (let y = 96; y < 300; y += 46) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Hanging workshop sign, top right.
  ctx.fillStyle = '#8a5a30';
  ctx.fillRect(1046, 96, 4, 26);
  ctx.fillRect(1180, 96, 4, 26);
  ctx.fillStyle = '#a9713f';
  roundRect(ctx, 1010, 118, 210, 54, 8);
  ctx.fill();
  ctx.strokeStyle = '#7c4f2a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f6f1e3';
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUMBLEWORKS', 1115, 138);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = '#e8d5ae';
  ctx.fillText('build · drop · break', 1115, 160);

  // Canyon pit, dark.
  ctx.fillStyle = PALETTE.canyon;
  ctx.fillRect(760, FIELD.groundY, 160, 56);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(760, FIELD.groundY, 160, 8);

  // Floor, two boards with plank lines.
  for (const [x0, x1] of [[0, 760], [920, 1280]]) {
    ctx.fillStyle = PALETTE.floor;
    ctx.fillRect(x0, FIELD.groundY, x1 - x0, 56);
    ctx.fillStyle = PALETTE.floorDark;
    ctx.fillRect(x0, FIELD.groundY, x1 - x0, 6);
    ctx.strokeStyle = PALETTE.floorLine;
    ctx.lineWidth = 2;
    for (let x = x0 + 60; x < x1; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, FIELD.groundY + 6);
      ctx.lineTo(x, FIELD.height);
      ctx.stroke();
    }
  }

  // Start pad: checkered strip on the left floor.
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2b2f36' : '#f6f1e3';
    ctx.fillRect(80 + i * 22, FIELD.groundY - 8, 22, 8);
  }

  // Shelf with brackets.
  ctx.fillStyle = PALETTE.crate;
  ctx.fillRect(60, 520, 300, 12);
  ctx.fillStyle = PALETTE.crateDark;
  ctx.fillRect(60, 520, 300, 4);
  ctx.beginPath();
  ctx.moveTo(90, 532);
  ctx.lineTo(90, 566);
  ctx.lineTo(124, 532);
  ctx.closePath();
  ctx.moveTo(330, 532);
  ctx.lineTo(330, 566);
  ctx.lineTo(296, 532);
  ctx.closePath();
  ctx.fillStyle = PALETTE.steelDark;
  ctx.fill();

  // Ramp wedge under its slope.
  ctx.fillStyle = PALETTE.ramp;
  ctx.beginPath();
  ctx.moveTo(380, 540);
  ctx.lineTo(540, 600);
  ctx.lineTo(540, FIELD.groundY);
  ctx.lineTo(380, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.rampEdge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(380, 540);
  ctx.lineTo(540, 600);
  ctx.stroke();

  // Goal pad: a golden checkered strip on the right ledge, with a flag.
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#f2b705' : '#2b2f36';
    ctx.fillRect(1060 + i * 20, FIELD.groundY - 8, 20, 8);
  }
  const pulse = 0.25 + 0.12 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(242, 183, 5, ${pulse})`;
  ctx.beginPath();
  ctx.arc(1120, 628, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a30';
  ctx.fillRect(1186, 576, 4, 88);
  ctx.fillStyle = PALETTE.goal;
  ctx.beginPath();
  ctx.moveTo(1190, 576);
  ctx.lineTo(1224, 586);
  ctx.lineTo(1190, 596);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.goal;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', 1120, 612);
}

function drawBall(ctx, body, color, ring) {
  const p = body.particles[0];
  const g = ctx.createRadialGradient(p.x - body.radius * 0.35, p.y - body.radius * 0.4, 2, p.x, p.y, body.radius);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, color);
  g.addColorStop(1, ring);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(43,47,54,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawCrate(ctx, body) {
  const ps = body.particles;
  // The drawn box is the collision box: the corner particles are the
  // centres of 7px circles and the edges are 7px capsules, so the box the
  // player sees is the corner quad grown by that radius — otherwise a
  // crate stacked on another looks like it floats 14px above it.
  const cx = (ps[0].x + ps[1].x + ps[2].x + ps[3].x) / 4;
  const cy = (ps[0].y + ps[1].y + ps[2].y + ps[3].y) / 4;
  const k = (body.size + 2 * ps[0].r) / body.size;
  const ex = ps.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }));
  ctx.beginPath();
  ctx.moveTo(ex[0].x, ex[0].y);
  for (let i = 1; i < 4; i += 1) ctx.lineTo(ex[i].x, ex[i].y);
  ctx.closePath();
  ctx.fillStyle = PALETTE.crate;
  ctx.fill();
  ctx.strokeStyle = PALETTE.crateDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Cross braces and nails.
  ctx.strokeStyle = 'rgba(124, 79, 42, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ex[0].x, ex[0].y);
  ctx.lineTo(ex[2].x, ex[2].y);
  ctx.moveTo(ex[1].x, ex[1].y);
  ctx.lineTo(ex[3].x, ex[3].y);
  ctx.stroke();
  ctx.fillStyle = PALETTE.crateDark;
  for (const p of ps) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlank(ctx, body) {
  const [a, b] = body.particles;
  const alive = body.constraints.length > 0 && body.constraints[0].alive;
  const drawHalf = (from, to, len) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const ex = from.x + (dx / d) * len;
    const ey = from.y + (dy / d) * len;
    ctx.strokeStyle = PALETTE.plank;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.plankDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  };
  if (alive) {
    drawHalf(a, b, Math.hypot(b.x - a.x, b.y - a.y));
  } else {
    // Snapped: two short stubs, so the break reads at a glance.
    drawHalf(a, b, 26);
    drawHalf(b, a, 26);
  }
}

function drawWheel(ctx, body) {
  const hub = body.hub;
  const rim = body.particles.slice(1);
  ctx.fillStyle = PALETTE.wheel;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, body.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2f36';
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, body.radius - 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9aa7b5';
  ctx.lineWidth = 3;
  for (const p of rim) {
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.wheelHub;
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(43,47,54,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawBomb(ctx, body, time) {
  const p = body.particles[0];
  ctx.fillStyle = PALETTE.bomb;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#565d68';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Fuse, sparking faster as it burns down.
  const flicker = 0.6 + 0.4 * Math.sin(time * (30 - body.fuse * 8));
  ctx.strokeStyle = PALETTE.fuse;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 19);
  ctx.quadraticCurveTo(p.x + 8, p.y - 30, p.x + 14, p.y - 26);
  ctx.stroke();
  ctx.fillStyle = `rgba(242, 201, 76, ${flicker})`;
  ctx.beginPath();
  ctx.arc(p.x + 14, p.y - 26, 4, 0, Math.PI * 2);
  ctx.fill();
  // Fuse countdown ring.
  ctx.strokeStyle = 'rgba(226, 87, 76, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, body.fuse / 2.6));
  ctx.stroke();
}

function drawBody(ctx, body, time) {
  switch (body.kind) {
    case 'ball':
      drawBall(ctx, body, PALETTE.ball, '#a83a32');
      break;
    case 'bouncy':
      drawBall(ctx, body, PALETTE.bouncy, '#c79a1e');
      break;
    case 'steel':
      drawBall(ctx, body, '#aeb9c6', PALETTE.steelDark);
      break;
    case 'heavy':
      drawBall(ctx, body, '#565d68', '#23272e');
      ctx.strokeStyle = '#f2c94c';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(body.particles[0].x, body.particles[0].y, body.radius - 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    case 'marble':
      drawBall(ctx, body, '#ffd94d', '#c78d00');
      break;
    case 'crate':
      drawCrate(ctx, body);
      break;
    case 'plank':
      drawPlank(ctx, body);
      break;
    case 'wheel':
      drawWheel(ctx, body);
      break;
    case 'bomb':
      drawBomb(ctx, body, time);
      break;
    default:
      break;
  }
  // Pinned particles wear a red nail.
  for (const p of body.particles) {
    if (!p.pinned) continue;
    ctx.fillStyle = PALETTE.pin;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEffects(ctx, effects) {
  for (const e of effects) {
    const age = e.t / e.life;
    if (e.kind === 'dust') {
      ctx.fillStyle = `rgba(220, 196, 145, ${0.55 * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (0.6 + age), 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'boom') {
      ctx.fillStyle = `rgba(242, 160, 61, ${0.7 * (1 - age)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (0.4 + age * 1.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(226, 87, 76, ${0.9 * (1 - age)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * (0.4 + age * 2.2), 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'chip' || e.kind === 'confetti') {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.rot);
      ctx.fillStyle = e.color;
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillRect(-e.size / 2, -e.size / 4, e.size, e.size / 2);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }
}

function drawBanner(ctx, banner) {
  ctx.fillStyle = 'rgba(43, 47, 54, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 340, 250, 600, 190, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.panelText;
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(banner.title, 640, 310);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#d8cdb2';
  ctx.fillText(banner.sub, 640, 360);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#9aa7b5';
  ctx.fillText(banner.hint, 640, 398);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(43, 47, 54, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 290, 190, 700, 300, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = PALETTE.panelText;
  ctx.font = `bold 64px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUMBLEWORKS', 640, 260);
  ctx.font = `24px ${FONT}`;
  ctx.fillStyle = '#f2c94c';
  ctx.fillText('a physics sandbox', 640, 310);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = '#d8cdb2';
  ctx.fillText('Build bridges. Drop wrecking balls. Break everything.', 640, 352);
  ctx.fillText('Then build it better.', 640, 380);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#9aa7b5';
  ctx.fillText('Click anywhere to start  ·  tools 1–8  ·  Space pauses  ·  C clears', 640, 440);
}

/** Draw one frame of the game, in logical 1280x720 coordinates. */
export function drawScene(ctx, state) {
  const { world, effects, time } = state;
  drawBackdrop(ctx, time);
  for (const body of world.bodies) drawBody(ctx, body, time);
  // Grab line: a dashed spring from the pointer to the held part.
  if (state.grab) {
    ctx.strokeStyle = 'rgba(43, 47, 54, 0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(state.grab.x, state.grab.y);
    ctx.lineTo(state.grab.px, state.grab.py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(state.grab.x, state.grab.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Plank preview while the player drags one out.
  if (state.preview) {
    const pv = state.preview;
    ctx.strokeStyle = 'rgba(217, 168, 96, 0.85)';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(pv.x1, pv.y1);
    ctx.lineTo(pv.x2, pv.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(pv.len)} px`, (pv.x1 + pv.x2) / 2, (pv.y1 + pv.y2) / 2 - 16);
  }
  drawEffects(ctx, effects);
  if (state.banner) drawBanner(ctx, state.banner);
  if (state.titleScreen) drawTitle(ctx);
}
