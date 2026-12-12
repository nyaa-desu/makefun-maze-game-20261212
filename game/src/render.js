// World rendering: the flooded court seen from above, lit by Wren's lantern.
// Deep teal stone, warm gold light. Explored corridors stay dimly visible
// (memory), unexplored court is abyss-dark, and the lantern pool around Wren
// is where colour and detail live. Everything is drawn in code — no images.

import { PALETTE, TUNING, VIEW } from './config.js';
import { DIRS, keyOf } from './maze.js';
import { cellHash } from './random.js';

const C = VIEW.cell;

/** World-to-screen transform for the current camera. */
export function makeCamera(game, fullWidth = false) {
  const fieldW = fullWidth ? VIEW.width : VIEW.fieldWidth;
  const ox = fieldW / 2 - (game.camera.x + 0.5) * C;
  const oy = VIEW.height / 2 - (game.camera.y + 0.5) * C;
  return {
    ox, oy, fieldW,
    x: (wx) => ox + (wx + 0.5) * C,
    y: (wy) => oy + (wy + 0.5) * C,
    cellLeft: (cx) => ox + cx * C,
    cellTop: (cy) => oy + cy * C,
    toCell: (sx, sy) => ({ x: Math.floor((sx - ox) / C), y: Math.floor((sy - oy) / C) }),
  };
}

/** Lantern light at a cell: 1 beside Wren, fading to memory-dim far away. */
function lightAt(game, cx, cy) {
  const d = Math.hypot(cx - game.player.x, cy - game.player.y);
  const flicker = 0.96 + 0.04 * Math.sin(game.clock * 11 + cx) * Math.sin(game.clock * 7.3);
  const lit = Math.max(0, 1 - d / (TUNING.lanternRadius * flicker));
  const floor = game.brightBackdrop ? 0.62 : 0.34;
  return floor + (1 - floor) * Math.pow(lit, 0.7);
}

function shade(ctx, x, y, w, h, light) {
  if (light >= 0.99) return;
  ctx.fillStyle = `rgba(4, 12, 20, ${(1 - light) * 0.82})`;
  ctx.fillRect(x, y, w, h);
}

/** One floor tile: worn stone, flooded sheen, or a crumbled hole. */
function drawFloor(ctx, game, cam, cx, cy) {
  const cell = game.maze.cells[cy][cx];
  const x = cam.cellLeft(cx);
  const y = cam.cellTop(cy);
  const vary = cellHash(cx, cy, 3);
  ctx.fillStyle = vary > 0.5 ? PALETTE.floorAlt : PALETTE.floor;
  ctx.fillRect(x, y, C, C);
  // Stone seams and a worn inner border.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, C - 1, C - 1);
  ctx.strokeStyle = 'rgba(120,190,205,0.07)';
  ctx.strokeRect(x + 5.5, y + 5.5, C - 11, C - 11);
  if (vary > 0.82) {
    ctx.fillStyle = 'rgba(77,144,142,0.20)'; // moss in the corners
    ctx.beginPath();
    ctx.arc(x + 8 + vary * 20, y + C - 9, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (cell.deep) {
    const shimmer = 0.5 + 0.5 * Math.sin(game.clock * 2.2 + cx * 1.7 + cy * 2.3);
    ctx.fillStyle = `rgba(27, 95, 122, ${0.55 + shimmer * 0.25})`;
    ctx.fillRect(x + 2, y + 2, C - 4, C - 4);
    ctx.strokeStyle = `rgba(63, 167, 196, ${0.25 + shimmer * 0.45})`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      const wy = y + 13 + i * 18 + Math.sin(game.clock * 3 + cx + i) * 2;
      ctx.beginPath();
      ctx.moveTo(x + 7, wy);
      ctx.quadraticCurveTo(x + C / 2, wy - 4, x + C - 7, wy);
      ctx.stroke();
    }
  }
  if (cell.cracked && !game.crumbled.has(keyOf(cx, cy))) {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 10);
    ctx.lineTo(x + 20, y + 22);
    ctx.lineTo(x + 16, y + 36);
    ctx.moveTo(x + 20, y + 22);
    ctx.lineTo(x + 34, y + 30);
    ctx.moveTo(x + 20, y + 22);
    ctx.lineTo(x + 30, y + 12);
    ctx.stroke();
  }
  if (game.crumbled.has(keyOf(cx, cy))) {
    ctx.fillStyle = '#02070c';
    ctx.beginPath();
    ctx.ellipse(x + C / 2, y + C / 2, C * 0.42, C * 0.36, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,190,200,0.25)';
    ctx.stroke();
  }
  shade(ctx, x, y, C, C, lightAt(game, cx, cy));
}

/** Raised stone walls with a drop shadow, drawn once per shared edge. */
function drawWalls(ctx, game, cam) {
  const segments = [];
  for (let cy = 0; cy < game.maze.height; cy++) {
    for (let cx = 0; cx < game.maze.width; cx++) {
      if (!game.explored.has(keyOf(cx, cy))) continue;
      const cell = game.maze.cells[cy][cx];
      const x = cam.cellLeft(cx);
      const y = cam.cellTop(cy);
      if (x < -C || y < -C || x > cam.fieldW + C || y > VIEW.height + C) continue;
      // North and west edges belong to this cell; south/east are the
      // neighbour's north/west, except on the court's outer rim.
      if (cell.walls & 1) segments.push([x, y, x + C, y, cx, cy]);
      if (cell.walls & 8) segments.push([x, y, x, y + C, cx, cy]);
      if (cy === game.maze.height - 1 && cell.walls & 4) segments.push([x, y + C, x + C, y + C, cx, cy]);
      if (cx === game.maze.width - 1 && cell.walls & 2) segments.push([x + C, y, x + C, y + C, cx, cy]);
    }
  }
  ctx.lineCap = 'round';
  // Shadow pass, offset down-right as if lit from Wren's lantern above.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 13;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    ctx.moveTo(x1 + 3, y1 + 5);
    ctx.lineTo(x2 + 3, y2 + 5);
  }
  ctx.stroke();
  // Stone body, tinted by how much lantern light reaches it.
  for (const [x1, y1, x2, y2, cx, cy] of segments) {
    const light = lightAt(game, cx, cy);
    ctx.strokeStyle = light > 0.72 ? PALETTE.stoneLight : light > 0.5 ? PALETTE.stone : PALETTE.deepStone;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(140, 210, 220, ${0.10 + light * 0.22})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 3);
    ctx.lineTo(x2, y2 - 3);
    ctx.stroke();
  }
}

/** A brass key, bobbing in its own small pool of light. */
function drawKey(ctx, game, cam, key) {
  const bob = Math.sin(game.clock * 2.6 + key.x) * 3;
  const x = cam.x(key.x);
  const y = cam.y(key.y) + bob;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
  glow.addColorStop(0, 'rgba(242,193,78,0.55)');
  glow.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 30, y - 30, 60, 60);
  ctx.strokeStyle = PALETTE.gold;
  ctx.fillStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x - 8, y - 6, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 1);
  ctx.lineTo(x + 13, y + 13);
  ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(x + 8, y + 8);
  ctx.lineTo(x + 14, y + 3);
  ctx.moveTo(x + 12, y + 12);
  ctx.lineTo(x + 18, y + 7);
  ctx.stroke();
}

/** A flask of lamp oil, amber glass with a cork. */
function drawFlask(ctx, game, cam, flask) {
  const x = cam.x(flask.x);
  const y = cam.y(flask.y) + Math.sin(game.clock * 2 + flask.y) * 1.6;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 24);
  glow.addColorStop(0, 'rgba(255,157,69,0.5)');
  glow.addColorStop(1, 'rgba(255,157,69,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 24, y - 24, 48, 48);
  ctx.fillStyle = '#b45f1d';
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 12);
  ctx.lineTo(x + 4, y - 12);
  ctx.lineTo(x + 8, y - 2);
  ctx.quadraticCurveTo(x + 10, y + 12, x, y + 13);
  ctx.quadraticCurveTo(x - 10, y + 12, x - 8, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.ellipse(x, y + 5, 6.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6b42';
  ctx.fillRect(x - 3.5, y - 16, 7, 5);
}

/** A brass door filling its cell; open doors swing aside, spent. */
function drawDoor(ctx, game, cam, door) {
  const x = cam.cellLeft(door.x);
  const y = cam.cellTop(door.y);
  if (door.open) {
    ctx.fillStyle = 'rgba(120, 84, 32, 0.55)';
    ctx.fillRect(x + 2, y + 2, 9, C - 4);
    ctx.fillStyle = 'rgba(242,193,78,0.25)';
    ctx.fillRect(x + 2, y + 2, 3, C - 4);
    return;
  }
  const grad = ctx.createLinearGradient(x, y, x + C, y + C);
  grad.addColorStop(0, '#8a5f22');
  grad.addColorStop(0.5, '#c89234');
  grad.addColorStop(1, '#7a521e');
  ctx.fillStyle = grad;
  ctx.fillRect(x + 4, y + 4, C - 8, C - 8);
  ctx.strokeStyle = '#5d3f14';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x + 8, y + 8, C - 16, C - 16);
  ctx.beginPath();
  ctx.moveTo(x + C / 2, y + 4);
  ctx.lineTo(x + C / 2, y + C - 4);
  ctx.stroke();
  // Rivets and the keyhole that tells the player what this wants.
  ctx.fillStyle = PALETTE.goldBright;
  for (const [rx, ry] of [[11, 11], [C - 11, 11], [11, C - 11], [C - 11, C - 11]]) {
    ctx.beginPath();
    ctx.arc(x + rx, y + ry, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2e1f08';
  ctx.beginPath();
  ctx.arc(x + C / 2, y + C / 2 - 3, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + C / 2 - 2.2, y + C / 2 - 2, 4.4, 9);
  shade(ctx, x, y, C, C, Math.max(0.62, lightAt(game, door.x, door.y)));
}

/** Sluice bars across a passage, rising and sinking on their timer. */
function drawSluice(ctx, game, cam, sluice) {
  const open = game.sluiceOpen(sluice);
  const t = ((game.levelTime / TUNING.sluicePeriod) + sluice.phase) % 1;
  const closedFor = TUNING.sluiceClosedFor / TUNING.sluicePeriod;
  // Animate the bars over the last moment before they change state.
  let drop = open ? 0 : 1;
  if (open && t > 0.92) drop = (t - 0.92) / 0.08;
  if (!open && t > closedFor - 0.08) drop = 1 - (t - (closedFor - 0.08)) / 0.08;
  if (drop <= 0.02) {
    // Open: only the iron frame and a warning glint remain.
    ctx.fillStyle = 'rgba(90,110,120,0.5)';
  }
  const vertical = sluice.nx !== sluice.x;
  const mx = cam.x((sluice.x + sluice.nx) / 2);
  const my = cam.y((sluice.y + sluice.ny) / 2);
  ctx.strokeStyle = drop > 0.5 ? '#9fb6c0' : 'rgba(159,182,192,0.45)';
  ctx.lineWidth = 4;
  const span = C * 0.92;
  const reach = span * drop;
  for (let i = -2; i <= 2; i++) {
    const off = i * (C / 5.4);
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(mx, my + off - span / 2 + (span - reach));
      ctx.lineTo(mx, my + off + span / 2);
    } else {
      ctx.moveTo(mx + off, my - span / 2 + (span - reach));
      ctx.lineTo(mx + off, my + span / 2);
    }
    ctx.stroke();
  }
  if (!open) {
    ctx.fillStyle = 'rgba(228,87,46,0.85)';
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The Dawn Gate: a gold arch pouring morning light into the court. */
function drawGate(ctx, game, cam) {
  const { exit } = game.court;
  const x = cam.x(exit.x);
  const y = cam.y(exit.y);
  const pulse = 0.85 + 0.15 * Math.sin(game.clock * 2.4);
  // Light beam rising from the gate, visible across the court.
  const beam = ctx.createLinearGradient(x, y - 190, x, y);
  beam.addColorStop(0, 'rgba(255,233,168,0)');
  beam.addColorStop(1, `rgba(255,233,168,${0.34 * pulse})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 6);
  ctx.lineTo(x + 7, y - 6);
  ctx.lineTo(x + 30, y - 190);
  ctx.lineTo(x - 30, y - 190);
  ctx.closePath();
  ctx.fill();
  // Rotating rays.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(game.clock * 0.35);
  ctx.fillStyle = `rgba(242,193,78,${0.16 * pulse})`;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.lineTo(52, 0);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 86);
  glow.addColorStop(0, `rgba(255,233,168,${0.75 * pulse})`);
  glow.addColorStop(0.45, 'rgba(242,193,78,0.34)');
  glow.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 86, y - 86, 172, 172);
  // Arch: two pillars, a lintel, and the bright doorway itself.
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 20);
  ctx.lineTo(x - 13, y - 8);
  ctx.quadraticCurveTo(x, y - 24, x + 13, y - 8);
  ctx.lineTo(x + 13, y + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x - 20, y - 14, 7, 34);
  ctx.fillRect(x + 13, y - 14, 7, 34);
  ctx.beginPath();
  ctx.arc(x, y - 12, 20, Math.PI, 0);
  ctx.lineWidth = 7;
  ctx.strokeStyle = PALETTE.gold;
  ctx.stroke();
  ctx.fillStyle = '#8a5f22';
  ctx.fillRect(x - 22, y + 18, 44, 5);
  // Sun disc in the arch.
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.arc(x, y - 14, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

/** A Pale Warden: hooded, masked, with its sight cone cast ahead. */
function drawWarden(ctx, game, cam, warden) {
  const x = cam.x(warden.x);
  const y = cam.y(warden.y);
  const angle = Math.atan2(warden.facing.dy, warden.facing.dx);
  const range = TUNING.wardenSight * C;
  const spread = 0.52;
  const cone = ctx.createRadialGradient(x, y, 8, x, y, range);
  const heat = warden.alert;
  cone.addColorStop(0, heat > 0.4 ? 'rgba(228,87,46,0.26)' : 'rgba(207,216,220,0.15)');
  cone.addColorStop(1, 'rgba(207,216,220,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, range, angle - spread, angle + spread);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = heat > 0.4 ? 'rgba(228,87,46,0.45)' : 'rgba(207,216,220,0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Cloak and mask.
  const bob = Math.sin(game.clock * 5 + warden.home.x) * 1.6;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(x, y + 17, 15, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const cloak = ctx.createLinearGradient(x, y - 20, x, y + 20);
  cloak.addColorStop(0, '#7d8fa0');
  cloak.addColorStop(1, '#42525f');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(x, y - 21 + bob);
  ctx.quadraticCurveTo(x + 16, y - 8 + bob, x + 14, y + 18);
  ctx.quadraticCurveTo(x, y + 12, x - 14, y + 18);
  ctx.quadraticCurveTo(x - 16, y - 8 + bob, x, y - 21 + bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.warden;
  ctx.beginPath();
  ctx.ellipse(x + warden.facing.dx * 3, y - 11 + bob, 7.6, 9.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16222c';
  const ex = warden.facing.dx * 3.4;
  const ey = warden.facing.dy * 2;
  ctx.beginPath();
  ctx.arc(x + ex - 3.2, y - 12 + bob + ey, 1.7, 0, Math.PI * 2);
  ctx.arc(x + ex + 3.2, y - 12 + bob + ey, 1.7, 0, Math.PI * 2);
  ctx.fill();
  if (heat > 0.15) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 21px ${'Georgia, serif'}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', x, y - 30 + bob);
  }
}

/** Wren herself: teal hood, gold scarf, and the lantern that is the game. */
function drawWren(ctx, game, cam) {
  const p = game.player;
  const bumpX = p.bump * -p.facing.dx * 3;
  const bumpY = p.bump * -p.facing.dy * 3;
  const x = cam.x(p.x) + bumpX;
  const y = cam.y(p.y) + bumpY;
  const bob = p.moving ? Math.abs(Math.sin(game.clock * 11)) * 2.6 : Math.sin(game.clock * 2.2) * 0.8;
  // Lantern pool.
  const radius = TUNING.lanternRadius * C * (0.55 + 0.45 * (game.oil / 100));
  const pool = ctx.createRadialGradient(x, y, 6, x, y, radius);
  pool.addColorStop(0, 'rgba(255,214,120,0.34)');
  pool.addColorStop(0.55, 'rgba(255,157,69,0.13)');
  pool.addColorStop(1, 'rgba(255,157,69,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(x, y - 18, x, y + 18);
  cloak.addColorStop(0, '#2a7f8c');
  cloak.addColorStop(1, '#14424f');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(x, y - 19 - bob);
  ctx.quadraticCurveTo(x + 14, y - 6 - bob, x + 12, y + 16);
  ctx.quadraticCurveTo(x, y + 11, x - 12, y + 16);
  ctx.quadraticCurveTo(x - 14, y - 6 - bob, x, y - 19 - bob);
  ctx.fill();
  // Scarf tails.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - p.facing.dx * 6, y - 6 - bob);
  ctx.quadraticCurveTo(
    x - p.facing.dx * 16 + Math.sin(game.clock * 6) * 3,
    y + 2 - bob,
    x - p.facing.dx * 19,
    y + 10 - bob,
  );
  ctx.stroke();
  // Face under the hood.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x + p.facing.dx * 2.6, y - 10 - bob + p.facing.dy * 1.6, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d5a68';
  ctx.beginPath();
  ctx.arc(x + p.facing.dx * 2.6, y - 13.5 - bob + p.facing.dy * 1.6, 7.4, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.fillStyle = '#26313a';
  ctx.beginPath();
  ctx.arc(x + p.facing.dx * 4 - 2.6, y - 9.6 - bob, 1.25, 0, Math.PI * 2);
  ctx.arc(x + p.facing.dx * 4 + 2.6, y - 9.6 - bob, 1.25, 0, Math.PI * 2);
  ctx.fill();
  // The lantern, held out toward her facing.
  const lx = x + p.facing.dx * 15 + (p.facing.dy !== 0 ? 9 : 0);
  const ly = y + 2 - bob + p.facing.dy * 10;
  const flame = 0.85 + 0.15 * Math.sin(game.clock * 13);
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26 * flame);
  lg.addColorStop(0, 'rgba(255,233,168,0.95)');
  lg.addColorStop(1, 'rgba(255,157,69,0)');
  ctx.fillStyle = lg;
  ctx.fillRect(lx - 28, ly - 28, 56, 56);
  ctx.strokeStyle = '#3a2c17';
  ctx.lineWidth = 2;
  ctx.strokeRect(lx - 5, ly - 7, 10, 14);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.beginPath();
  ctx.ellipse(lx, ly + 1, 3.2, 4.6 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Chalk arrows Wren has left herself, and the click-path she is walking. */
function drawMarks(ctx, game, cam) {
  ctx.strokeStyle = 'rgba(244,241,228,0.85)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const k of game.chalkMarks) {
    const [cx, cy] = k.split(',').map(Number);
    const x = cam.x(cx);
    const y = cam.y(cy);
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 10);
    ctx.lineTo(x + 8, y - 10);
    ctx.moveTo(x + 1, y - 10);
    ctx.lineTo(x + 8, y - 10);
    ctx.lineTo(x + 8, y - 3);
    ctx.stroke();
  }
  if (game.path.length > 0) {
    ctx.fillStyle = 'rgba(255,233,168,0.75)';
    for (const cell of game.path) {
      ctx.beginPath();
      ctx.arc(cam.x(cell.x), cam.y(cell.y), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The compass pulse: a gold needle swinging toward the Dawn Gate. */
function drawCompass(ctx, game, cam) {
  if (game.clock >= game.compassUntil) return;
  const p = game.player;
  const x = cam.x(p.x);
  const y = cam.y(p.y);
  const angle = Math.atan2(game.court.exit.y - p.y, game.court.exit.x - p.x);
  const fade = Math.min(1, (game.compassUntil - game.clock) / 0.7);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = fade;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(150, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.beginPath();
  ctx.moveTo(168, 0);
  ctx.lineTo(146, -9);
  ctx.lineTo(152, 0);
  ctx.lineTo(146, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Dust motes drifting in the lantern light. */
function drawMotes(ctx, game, cam) {
  ctx.fillStyle = 'rgba(255,233,168,0.5)';
  for (let i = 0; i < 46; i++) {
    const seed = cellHash(i, 7, 11);
    const drift = (game.clock * (0.05 + seed * 0.08) + seed * 9) % 1;
    const wx = game.player.x + (seed - 0.5) * 11 + Math.sin(game.clock * 0.7 + i) * 0.3;
    const wy = game.player.y + ((seed * 7.3) % 1 - 0.5) * 9 - drift * 1.6;
    const d = Math.hypot(wx - game.player.x, wy - game.player.y);
    if (d > TUNING.lanternRadius) continue;
    ctx.globalAlpha = 0.5 * (1 - d / TUNING.lanternRadius);
    ctx.beginPath();
    ctx.arc(cam.x(wx), cam.y(wy), 1.4 + seed * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw the whole court. `fullWidth` is for the title-screen backdrop. */
export function renderWorld(ctx, game, fullWidth = false) {
  const cam = makeCamera(game, fullWidth);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, cam.fieldW, VIEW.height);
  ctx.clip();
  ctx.fillStyle = PALETTE.abyss;
  ctx.fillRect(0, 0, cam.fieldW, VIEW.height);
  // Faint drowned stonework in the unlit dark, so the abyss has texture.
  ctx.fillStyle = 'rgba(33,88,106,0.10)';
  for (let i = 0; i < 90; i++) {
    const hx = cellHash(i, 31, 5) * cam.fieldW;
    const hy = cellHash(i, 47, 6) * VIEW.height;
    ctx.fillRect(hx, hy, 26, 3);
  }
  for (let cy = 0; cy < game.maze.height; cy++) {
    for (let cx = 0; cx < game.maze.width; cx++) {
      if (!game.explored.has(keyOf(cx, cy))) continue;
      const x = cam.cellLeft(cx);
      const y = cam.cellTop(cy);
      if (x < -C || y < -C || x > cam.fieldW + C || y > VIEW.height + C) continue;
      drawFloor(ctx, game, cam, cx, cy);
    }
  }
  drawMarks(ctx, game, cam);
  for (const flask of game.court.flasks) {
    if (!flask.taken && game.explored.has(keyOf(flask.x, flask.y))) drawFlask(ctx, game, cam, flask);
  }
  for (const key of game.court.keys) {
    if (!key.taken && game.explored.has(keyOf(key.x, key.y))) drawKey(ctx, game, cam, key);
  }
  for (const door of game.court.doors) {
    if (game.explored.has(keyOf(door.x, door.y))) drawDoor(ctx, game, cam, door);
  }
  for (const sluice of game.court.sluices) {
    if (game.explored.has(keyOf(sluice.x, sluice.y)) || game.explored.has(keyOf(sluice.nx, sluice.ny))) {
      drawSluice(ctx, game, cam, sluice);
    }
  }
  if (game.explored.has(keyOf(game.court.exit.x, game.court.exit.y)) || fullWidth) drawGate(ctx, game, cam);
  drawWalls(ctx, game, cam);
  for (const warden of game.wardens) {
    if (game.explored.has(keyOf(Math.round(warden.x), Math.round(warden.y))) || fullWidth) {
      drawWarden(ctx, game, cam, warden);
    }
  }
  drawWren(ctx, game, cam);
  drawCompass(ctx, game, cam);
  drawMotes(ctx, game, cam);
  // Vignette: the dark pressing in at the edges of sight.
  const vig = ctx.createRadialGradient(
    cam.fieldW / 2, VIEW.height / 2, VIEW.height * 0.42,
    cam.fieldW / 2, VIEW.height / 2, VIEW.height * 0.86,
  );
  vig.addColorStop(0, 'rgba(2,8,14,0)');
  vig.addColorStop(1, 'rgba(2,8,14,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, cam.fieldW, VIEW.height);
  // Low-oil warning: the vignette breathes red as the lantern starves.
  if (game.oil < 24 && game.screen === 'play') {
    const pulse = 0.10 + 0.08 * Math.sin(game.clock * 5);
    const warn = ctx.createRadialGradient(
      cam.fieldW / 2, VIEW.height / 2, VIEW.height * 0.3,
      cam.fieldW / 2, VIEW.height / 2, VIEW.height * 0.8,
    );
    warn.addColorStop(0, 'rgba(228,87,46,0)');
    warn.addColorStop(1, `rgba(228,87,46,${pulse})`);
    ctx.fillStyle = warn;
    ctx.fillRect(0, 0, cam.fieldW, VIEW.height);
  }
  ctx.restore();
  return cam;
}

export { DIRS };
