// Heads-up display and screens: the parchment panel with the filling map
// and the run's counters (time, steps, oil, keys, chalk, deaths), plus the
// title, how-to-play, court list, pause, court-clear and victory screens.
// Buttons drawn here register themselves for main.js to hit-test clicks.

import { FONTS, PALETTE, TUNING, VIEW, formatTime, ratingFor } from './config.js';
import { LEVELS, STORY } from './levels.js';
import { drawMinimap, drawParchment } from './minimap.js';

export const buttons = [];

function button(ctx, id, x, y, w, h, label, mouse, primary = false) {
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = primary ? (hover ? '#d9a83c' : PALETTE.gold) : hover ? 'rgba(232,213,168,0.92)' : 'rgba(232,213,168,0.72)';
  ctx.strokeStyle = '#8a5f22';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold ${primary ? 23 : 20}px ${FONTS.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  buttons.push({ id, x, y, w, h });
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

function keyIcon(ctx, x, y, filled) {
  ctx.strokeStyle = filled ? '#b57e26' : 'rgba(107,84,50,0.45)';
  ctx.fillStyle = filled ? PALETTE.gold : 'transparent';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  if (filled) ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 5, y + 5);
  ctx.lineTo(x + 17, y + 17);
  ctx.moveTo(x + 12, y + 12);
  ctx.lineTo(x + 18, y + 7);
  ctx.stroke();
}

function counter(ctx, label, value, x, y, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 13px ${FONTS.body}`;
  ctx.fillText(label, x, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 30px ${FONTS.display}`;
  ctx.fillText(value, x, y + 32);
}

/** The right-hand parchment panel shown while a court is being played. */
export function drawPanel(ctx, game) {
  const x = VIEW.panelX;
  drawParchment(ctx, x, 0, VIEW.panelWidth, VIEW.height);
  ctx.strokeStyle = 'rgba(58,44,23,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 1.5, 0);
  ctx.lineTo(x + 1.5, VIEW.height);
  ctx.stroke();
  const pad = x + 28;
  const innerW = VIEW.panelWidth - 56;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 15px ${FONTS.body}`;
  ctx.fillText(`COURT ${game.level.numeral} OF V`, pad, 42);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 27px ${FONTS.display}`;
  ctx.fillText(game.level.name, pad, 74);
  // The map that fills as Wren goes.
  const charted = drawMinimap(ctx, game, pad, 92, innerW, 292);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `italic 15px ${FONTS.body}`;
  ctx.fillText(`Charted ${Math.round(charted * 100)}% — ink where Wren has walked`, pad, 404);
  ctx.strokeStyle = 'rgba(101,72,32,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pad, 420);
  ctx.lineTo(pad + innerW, 420);
  ctx.stroke();
  // The run, timed and counted.
  counter(ctx, 'COURT TIME', formatTime(game.levelTime), pad, 448);
  counter(ctx, 'TOTAL TIME', formatTime(game.totalTime), pad + innerW, 448, 'right');
  counter(ctx, 'STEPS', String(game.totalSteps), pad, 512);
  counter(ctx, 'DEATHS', String(game.deaths), pad + innerW, 512, 'right');
  // Lantern oil: the meter every wrong turn drains.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 13px ${FONTS.body}`;
  ctx.fillText('LANTERN OIL', pad, 578);
  ctx.textAlign = 'right';
  ctx.fillStyle = game.oil < 24 ? PALETTE.danger : PALETTE.ink;
  ctx.font = `bold 17px ${FONTS.display}`;
  ctx.fillText(`${Math.ceil(game.oil)}%`, pad + innerW, 578);
  ctx.fillStyle = 'rgba(101,72,32,0.28)';
  roundRect(ctx, pad, 586, innerW, 17, 8);
  ctx.fill();
  const oilFrac = Math.max(0, game.oil / TUNING.oilMax);
  const oilGrad = ctx.createLinearGradient(pad, 0, pad + innerW, 0);
  oilGrad.addColorStop(0, '#b45f1d');
  oilGrad.addColorStop(1, PALETTE.gold);
  ctx.fillStyle = game.oil < 24 ? PALETTE.danger : oilGrad;
  if (oilFrac > 0.01) {
    roundRect(ctx, pad, 586, Math.max(14, innerW * oilFrac), 17, 8);
    ctx.fill();
  }
  // Sprint stamina, slimmer beneath the oil.
  ctx.fillStyle = 'rgba(101,72,32,0.22)';
  roundRect(ctx, pad, 610, innerW, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = PALETTE.moss;
  roundRect(ctx, pad, 610, Math.max(7, innerW * (game.stamina / TUNING.staminaMax)), 7, 3.5);
  ctx.fill();
  // Brass keys held against doors still shut, and chalk remaining.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 13px ${FONTS.body}`;
  ctx.fillText('BRASS KEYS', pad, 650);
  const doorsShut = game.court.doors.filter((d) => !d.open).length;
  for (let i = 0; i < Math.max(game.level.keys, 1); i++) {
    keyIcon(ctx, pad + 12 + i * 40, 668, i < game.keysHeld);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 18px ${FONTS.display}`;
  ctx.fillText(`${game.keysHeld} held · ${doorsShut} door${doorsShut === 1 ? '' : 's'} shut`, pad + 12 + game.level.keys * 40 + 8, 676);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `bold 13px ${FONTS.body}`;
  ctx.fillText('CHALK', pad, 712);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 20px ${FONTS.display}`;
  ctx.fillText(`✕ ${game.chalk}`, pad + 62, 714);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `13.5px ${FONTS.body}`;
  ctx.fillText('Space chalk · C compass', pad + 128, 712);
  ctx.font = `italic 14.5px ${FONTS.body}`;
  wrapText(ctx, game.level.lesson, pad, 744, innerW, 19);
}

/** Keeper's words and warnings, as a parchment pill over the court. */
export function drawToast(ctx, game) {
  if (!game.toast || game.clock > game.toastUntil) return;
  const fade = Math.min(1, (game.toastUntil - game.clock) / 0.6);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.font = `italic 19px ${FONTS.body}`;
  const w = Math.min(VIEW.fieldWidth - 90, ctx.measureText(game.toast).width + 52);
  const x = (VIEW.fieldWidth - w) / 2;
  const y = VIEW.height - 74;
  ctx.fillStyle = 'rgba(232,213,168,0.94)';
  ctx.strokeStyle = '#8a5f22';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 46, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Shrink long keeper lines to fit the pill.
  let size = 19;
  while (ctx.measureText(game.toast).width > w - 40 && size > 13) {
    size -= 1;
    ctx.font = `italic ${size}px ${FONTS.body}`;
  }
  ctx.fillText(game.toast, VIEW.fieldWidth / 2, y + 24);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function dimCourt(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(4, 14, 22, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function parchmentCard(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x + 8, y + 12, w, h, 16);
  ctx.fill();
  drawParchment(ctx, x, y, w, h);
  ctx.strokeStyle = '#8a5f22';
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
  return { x, y };
}

/** Title screen over the live, lantern-lit court behind it. */
export function drawTitle(ctx, game, mouse) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(4,14,22,0.52)');
  grad.addColorStop(0.45, 'rgba(4,14,22,0.22)');
  grad.addColorStop(1, 'rgba(4,14,22,0.58)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `bold 21px ${FONTS.body}`;
  ctx.fillText('· T H E   D R O W N E D   P A L A C E   A W A I T S ·', VIEW.width / 2, 96);
  ctx.shadowColor = 'rgba(242,193,78,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#fff3cf';
  ctx.font = `bold 92px ${FONTS.display}`;
  ctx.fillText('Wren and the', VIEW.width / 2, 188);
  ctx.fillText('Sunken Court', VIEW.width / 2, 284);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `italic 24px ${FONTS.body}`;
  ctx.fillText('Five flooded courts. One lantern. Every wrong turn costs oil.', VIEW.width / 2, 332);
  ctx.fillStyle = 'rgba(244,241,228,0.92)';
  ctx.font = `18.5px ${FONTS.body}`;
  wrapText(ctx, STORY, VIEW.width / 2, 378, 760, 26);
  button(ctx, 'begin', VIEW.width / 2 - 170, 486, 340, 58, '✦  Begin the Descent', mouse, true);
  button(ctx, 'how', VIEW.width / 2 - 170, 558, 164, 48, 'How to Play', mouse);
  button(ctx, 'levels', VIEW.width / 2 + 6, 558, 164, 48, 'The Courts', mouse);
  ctx.fillStyle = 'rgba(244,241,228,0.85)';
  ctx.font = `16.5px ${FONTS.body}`;
  ctx.fillText('WASD / arrows or click to walk · Shift sprint · Space chalk · C compass · P pause · M mute', VIEW.width / 2, 656);
  if (game.best.total) {
    ctx.fillStyle = PALETTE.goldBright;
    ctx.font = `bold 18px ${FONTS.display}`;
    ctx.fillText(`Best full descent: ${formatTime(game.best.total)}`, VIEW.width / 2, 694);
  }
}

export function drawHow(ctx, game, mouse) {
  dimCourt(ctx, 0.62);
  const { x, y } = parchmentCard(ctx, 820, 600);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 38px ${FONTS.display}`;
  ctx.fillText('How to Play', x + 48, y + 66);
  const lines = [
    ['The goal', 'Cross each flooded court and escape through the glowing Dawn Gate. Brass doors bar the way — each wants a brass key hidden somewhere in the court before it.'],
    ['The map', 'The parchment map inks itself in as you explore. The gold sun is the Dawn Gate once seen; gold diamonds are keys; brass squares are doors; crosses are your chalk.'],
    ['Oil is time', 'Your lantern burns oil constantly, and three times faster wading deep water. Wrong turns are never free. At zero oil the dark sends you back to the entrance. Oil flasks refill the lamp.'],
    ['Tools', 'Space drops a chalk mark (shown on the map). C burns a little oil for a compass pulse pointing at the Dawn Gate. Shift sprints while stamina lasts. Click any corridor to pathfind there.'],
    ['Dangers', 'Pale Wardens patrol with sight cones — be caught and you restart the court with less oil. Sluice gates bar passages on a timer. Cracked floors crumble behind you.'],
    ['The run', 'Every court is timed and counted: time, steps, deaths. Beat par for an S lantern rating, and clear all five courts for the full descent.'],
  ];
  let cy = y + 108;
  for (const [head, body] of lines) {
    ctx.fillStyle = '#8a5f22';
    ctx.font = `bold 19px ${FONTS.display}`;
    ctx.fillText(head, x + 48, cy);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `17.5px ${FONTS.body}`;
    cy = wrapText(ctx, body, x + 48, cy + 25, 724, 23) + 10;
  }
  button(ctx, 'back', VIEW.width / 2 - 110, y + 600 - 70, 220, 50, 'Back', mouse, true);
}

export function drawLevels(ctx, game, mouse) {
  dimCourt(ctx, 0.62);
  const { x, y } = parchmentCard(ctx, 820, 600);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 38px ${FONTS.display}`;
  ctx.fillText('The Five Courts', x + 48, y + 66);
  ctx.font = `italic 17px ${FONTS.body}`;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('Choose a court to begin there, or descend from the first for a full run.', x + 48, y + 96);
  LEVELS.forEach((level, i) => {
    const ry = y + 122 + i * 76;
    const hover = mouse.x >= x + 40 && mouse.x <= x + 780 && mouse.y >= ry && mouse.y <= ry + 64;
    ctx.fillStyle = hover ? 'rgba(181,126,38,0.20)' : 'rgba(101,72,32,0.08)';
    roundRect(ctx, x + 40, ry, 740, 64, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(101,72,32,0.4)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#8a5f22';
    ctx.font = `bold 30px ${FONTS.display}`;
    ctx.fillText(level.numeral, x + 62, ry + 42);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 23px ${FONTS.display}`;
    ctx.fillText(level.name, x + 128, ry + 30);
    ctx.font = `15.5px ${FONTS.body}`;
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText(
      `${level.width}×${level.height} · ${level.keys} key${level.keys > 1 ? 's' : ''} · ${level.wardens} warden${level.wardens === 1 ? '' : 's'}${level.sluices ? ` · ${level.sluices} sluices` : ''} · par ${formatTime(level.par)}`,
      x + 128, ry + 53,
    );
    const best = game.best[`court-${i}`];
    ctx.textAlign = 'right';
    ctx.fillStyle = best ? '#8a5f22' : PALETTE.inkSoft;
    ctx.font = `bold 18px ${FONTS.display}`;
    ctx.fillText(best ? `best ${formatTime(best)}` : 'unlit', x + 756, ry + 40);
    ctx.textAlign = 'left';
    buttons.push({ id: `level-${i}`, x: x + 40, y: ry, w: 740, h: 64 });
  });
  button(ctx, 'back', VIEW.width / 2 - 110, y + 600 - 70, 220, 50, 'Back', mouse, true);
}

export function drawPause(ctx, game, mouse) {
  dimCourt(ctx, 0.6);
  const { x, y } = parchmentCard(ctx, 520, 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 40px ${FONTS.display}`;
  ctx.fillText('The Lantern Rests', VIEW.width / 2, y + 74);
  ctx.font = `italic 18px ${FONTS.body}`;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText(`${game.level.name} · ${formatTime(game.levelTime)} · ${game.levelSteps} steps`, VIEW.width / 2, y + 110);
  button(ctx, 'resume', VIEW.width / 2 - 150, y + 146, 300, 54, 'Keep Walking', mouse, true);
  button(ctx, 'restart', VIEW.width / 2 - 150, y + 214, 300, 50, 'Restart Court (R)', mouse);
  button(ctx, 'quit', VIEW.width / 2 - 150, y + 278, 300, 50, 'Abandon Descent', mouse);
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `15px ${FONTS.body}`;
  ctx.fillText('P / Esc resume · M mute', VIEW.width / 2, y + 372);
  void x;
}

/** Court-clear panel: the finish that lands, with rating and counters. */
export function drawClear(ctx, game, mouse) {
  dimCourt(ctx, 0.42);
  const result = game.results[game.results.length - 1];
  const rating = ratingFor(game.level, result.time, result.deaths);
  const { x, y } = parchmentCard(ctx, 640, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8a5f22';
  ctx.font = `bold 17px ${FONTS.body}`;
  ctx.fillText(`C O U R T   ${game.level.numeral}   R E L I T`, VIEW.width / 2, y + 58);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `bold 44px ${FONTS.display}`;
  ctx.fillText(game.level.name, VIEW.width / 2, y + 108);
  // The lantern rating, huge and gold.
  ctx.shadowColor = 'rgba(242,193,78,0.8)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 110px ${FONTS.display}`;
  ctx.fillText(rating, VIEW.width / 2, y + 232);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = `italic 17px ${FONTS.body}`;
  ctx.fillText(rating === 'S' ? 'A flawless relighting.' : rating === 'A' ? 'Bright and sure-footed.' : rating === 'B' ? 'Lit, with a few wrong turns.' : 'Lit — the dark nearly kept you.', VIEW.width / 2, y + 264);
  const rows = [
    ['Court time', formatTime(result.time)],
    ['Par', formatTime(game.level.par)],
    ['Steps', String(result.steps)],
    ['Deaths', String(result.deaths)],
    ['Descent so far', formatTime(game.totalTime)],
  ];
  let ry = y + 300;
  ctx.font = `19px ${FONTS.body}`;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText(label, x + 150, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 19px ${FONTS.display}`;
    ctx.fillText(value, x + 490, ry);
    ctx.font = `19px ${FONTS.body}`;
    ry += 30;
  }
  ctx.textAlign = 'center';
  button(ctx, 'next', VIEW.width / 2 - 170, y + 500 - 72, 340, 56, `Descend to Court ${LEVELS[game.levelIndex + 1].numeral}  ✦`, mouse, true);
}

/** Final victory: the whole descent, counted. */
export function drawVictory(ctx, game, mouse) {
  dimCourt(ctx, 0.45);
  const { x, y } = parchmentCard(ctx, 720, 620);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(242,193,78,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#a86e14';
  ctx.font = `bold 54px ${FONTS.display}`;
  ctx.fillText('☀ Dawn, at Last', VIEW.width / 2, y + 80);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `italic 19px ${FONTS.body}`;
  ctx.fillText('All five courts burn bright beneath the water. Wren climbs into morning.', VIEW.width / 2, y + 116);
  let ry = y + 166;
  ctx.font = `19px ${FONTS.body}`;
  game.results.forEach((result) => {
    const level = LEVELS[result.level];
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`${level.numeral}. ${level.name}`, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.font = `bold 19px ${FONTS.display}`;
    ctx.fillText(`${formatTime(result.time)} · ${result.steps} steps · ${ratingFor(level, result.time, result.deaths)}`, x + 630, ry);
    ctx.font = `19px ${FONTS.body}`;
    ry += 36;
  });
  ctx.strokeStyle = 'rgba(101,72,32,0.5)';
  ctx.beginPath();
  ctx.moveTo(x + 90, ry - 14);
  ctx.lineTo(x + 630, ry - 14);
  ctx.stroke();
  const totals = [
    ['Total time', formatTime(game.totalTime)],
    ['Total steps', String(game.totalSteps)],
    ['Deaths', String(game.deaths)],
    ['Best descent', game.best.total ? formatTime(game.best.total) : '—'],
  ];
  ry += 16;
  for (const [label, value] of totals) {
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText(label, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold 21px ${FONTS.display}`;
    ctx.fillText(value, x + 630, ry);
    ctx.font = `19px ${FONTS.body}`;
    ry += 34;
  }
  ctx.textAlign = 'center';
  button(ctx, 'again', VIEW.width / 2 - 170, y + 620 - 76, 340, 56, 'Descend Again', mouse, true);
}
