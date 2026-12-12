// The parchment map in the right-hand panel. It fills in as Wren explores:
// corridors she has walked are inked, the rest is blank parchment, and the
// Dawn Gate, brass keys, chalk marks and doors appear once she has seen
// them. This is the map the whole run is planned on.

import { PALETTE } from './config.js';
import { keyOf } from './maze.js';
import { cellHash } from './random.js';

/** Aged parchment: warm base, fibre flecks, darkened edges, a ruled border. */
export function drawParchment(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#efdcb2');
  grad.addColorStop(0.55, PALETTE.parchment);
  grad.addColorStop(1, '#d9bf8a');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(138,107,66,0.16)';
  for (let i = 0; i < 130; i++) {
    const fx = x + cellHash(i, 91, 2) * w;
    const fy = y + cellHash(i, 57, 4) * h;
    ctx.fillRect(fx, fy, 5 + cellHash(i, 3, 8) * 9, 1.1);
  }
  const edge = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.34, x + w / 2, y + h / 2, h * 0.78);
  edge.addColorStop(0, 'rgba(101,72,32,0)');
  edge.addColorStop(1, 'rgba(101,72,32,0.30)');
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(101,72,32,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  ctx.strokeStyle = 'rgba(101,72,32,0.30)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
}

/**
 * Ink the explored court into the box (x, y, w, h). Returns the explored
 * fraction so the HUD can show how much of the court Wren has charted.
 */
export function drawMinimap(ctx, game, x, y, w, h) {
  const { maze } = game;
  const scale = Math.min(w / maze.width, h / maze.height);
  const ox = x + (w - maze.width * scale) / 2;
  const oy = y + (h - maze.height * scale) / 2;
  // Unexplored parchment inside the court outline: a faint survey grid.
  ctx.strokeStyle = 'rgba(107,84,50,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(ox, oy, maze.width * scale, maze.height * scale);
  for (let i = 1; i < maze.width; i += 2) {
    ctx.beginPath();
    ctx.moveTo(ox + i * scale, oy);
    ctx.lineTo(ox + i * scale, oy + maze.height * scale);
    ctx.stroke();
  }
  for (let i = 1; i < maze.height; i += 2) {
    ctx.beginPath();
    ctx.moveTo(ox, oy + i * scale);
    ctx.lineTo(ox + maze.width * scale, oy + i * scale);
    ctx.stroke();
  }
  // Explored corridors: inked floor, deep water washed blue, then walls.
  for (let cy = 0; cy < maze.height; cy++) {
    for (let cx = 0; cx < maze.width; cx++) {
      if (!game.explored.has(keyOf(cx, cy))) continue;
      const cell = maze.cells[cy][cx];
      ctx.fillStyle = cell.deep ? 'rgba(27,95,122,0.55)' : 'rgba(255,248,226,0.75)';
      ctx.fillRect(ox + cx * scale, oy + cy * scale, scale, scale);
      if (game.crumbled.has(keyOf(cx, cy))) {
        ctx.fillStyle = 'rgba(40,30,18,0.8)';
        ctx.beginPath();
        ctx.arc(ox + (cx + 0.5) * scale, oy + (cy + 0.5) * scale, scale * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1.6, scale * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let cy = 0; cy < maze.height; cy++) {
    for (let cx = 0; cx < maze.width; cx++) {
      if (!game.explored.has(keyOf(cx, cy))) continue;
      const cell = maze.cells[cy][cx];
      const px = ox + cx * scale;
      const py = oy + cy * scale;
      if (cell.walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + scale, py); }
      if (cell.walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + scale); }
      if (cy === maze.height - 1 && cell.walls & 4) { ctx.moveTo(px, py + scale); ctx.lineTo(px + scale, py + scale); }
      if (cx === maze.width - 1 && cell.walls & 2) { ctx.moveTo(px + scale, py); ctx.lineTo(px + scale, py + scale); }
    }
  }
  ctx.stroke();
  const dot = (cx, cy) => [ox + (cx + 0.5) * scale, oy + (cy + 0.5) * scale];
  // Chalk marks, as white crosses ringed in ink so they read on parchment.
  for (const k of game.chalkMarks) {
    const [cx, cy] = k.split(',').map(Number);
    const [px, py] = dot(cx, cy);
    const r = Math.max(3, scale * 0.3);
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r);
    ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r);
    ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }
  // Doors Wren has seen: brass squares, hollow once opened.
  for (const door of game.court.doors) {
    if (!game.explored.has(keyOf(door.x, door.y))) continue;
    const [px, py] = dot(door.x, door.y);
    const r = Math.max(3.4, scale * 0.34);
    if (door.open) {
      ctx.strokeStyle = '#8a5f22';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px - r, py - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = '#b57e26';
      ctx.fillRect(px - r, py - r, r * 2, r * 2);
      ctx.fillStyle = '#3a2c17';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Keys seen but not yet taken, as gold diamonds.
  game.court.keys.forEach((key, i) => {
    if (key.taken || !game.seenKeys.has(i)) return;
    const [px, py] = dot(key.x, key.y);
    const r = Math.max(4, scale * 0.38);
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = '#8a5f22';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, py - r);
    ctx.lineTo(px + r, py);
    ctx.lineTo(px, py + r);
    ctx.lineTo(px - r, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  // The Dawn Gate, once seen: a gold sun that pulses on the parchment.
  if (game.seenExit) {
    const [px, py] = dot(game.court.exit.x, game.court.exit.y);
    const r = Math.max(5, scale * 0.46) * (1 + 0.12 * Math.sin(game.clock * 3));
    const glow = ctx.createRadialGradient(px, py, 1, px, py, r * 2.6);
    glow.addColorStop(0, 'rgba(242,193,78,0.8)');
    glow.addColorStop(1, 'rgba(242,193,78,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - r * 2.6, py - r * 2.6, r * 5.2, r * 5.2);
    ctx.strokeStyle = '#b57e26';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + game.clock * 0.4;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * r * 0.8, py + Math.sin(a) * r * 0.8);
      ctx.lineTo(px + Math.cos(a) * r * 1.35, py + Math.sin(a) * r * 1.35);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.goldBright;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Entrance marker and Wren herself, ringed so she is never lost on paper.
  const [sx, sy] = dot(game.court.start.x, game.court.start.y);
  ctx.fillStyle = PALETTE.moss;
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(2.6, scale * 0.24), 0, Math.PI * 2);
  ctx.fill();
  const [px, py] = dot(game.player.x, game.player.y);
  ctx.fillStyle = '#1d7a8c';
  ctx.strokeStyle = '#fff8e2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.2, scale * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(29,122,140,0.55)';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(7, scale * 0.68) + Math.sin(game.clock * 3.4) * 1.4, 0, Math.PI * 2);
  ctx.stroke();
  return game.explored.size / (maze.width * maze.height);
}
