// Screenshot staging behind ?shot=cover|sluice|court|dawn. Each scene puts
// the real game into a genuine mid-run state — Wren partway along a court's
// solution, the parchment map inked where she has walked, wardens on patrol,
// counters at believable values — then freezes the simulation so the frame
// is deterministic. Nothing here draws; it only sets state the game renders.

import { SCREEN } from './state.js';
import { keyOf } from './maze.js';

/** Ink the map around a walked route, as exploration would have. */
function revealAlong(game, cells, radius) {
  for (const cell of cells) {
    for (let cy = cell.y - radius; cy <= cell.y + radius; cy++) {
      for (let cx = cell.x - radius; cx <= cell.x + radius; cx++) {
        if (cx < 0 || cy < 0 || cx >= game.maze.width || cy >= game.maze.height) continue;
        if (Math.hypot(cx - cell.x, cy - cell.y) <= radius + 0.4) {
          game.explored.add(keyOf(cx, cy));
        }
      }
    }
  }
  game.reveal();
}

function placeWren(game, cell, facing = { dx: 1, dy: 0 }) {
  game.player.x = cell.x;
  game.player.y = cell.y;
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.facing = facing;
  game.camera.x = cell.x;
  game.camera.y = cell.y;
  game.reveal();
}

/** Put a warden a few cells ahead on the route, cone cast toward Wren. */
function stageWarden(game, aheadCell, towardCell, alert = 0.35) {
  if (game.wardens.length === 0) return;
  const warden = game.wardens[0];
  warden.x = aheadCell.x;
  warden.y = aheadCell.y;
  warden.cellX = aheadCell.x;
  warden.cellY = aheadCell.y;
  const dx = towardCell.x - aheadCell.x;
  const dy = towardCell.y - aheadCell.y;
  const len = Math.hypot(dx, dy) || 1;
  warden.facing = { dx: dx / len, dy: dy / len };
  warden.alert = alert;
  game.explored.add(keyOf(aheadCell.x, aheadCell.y));
}

/** The title backdrop: a whole court lamplit behind the menu. */
export function stageTitleBackdrop(game) {
  game.loadLevel(2, 'title-backdrop');
  const centre = { x: Math.floor(game.maze.width / 2), y: Math.floor(game.maze.height / 2) };
  for (let cy = 0; cy < game.maze.height; cy++) {
    for (let cx = 0; cx < game.maze.width; cx++) game.explored.add(keyOf(cx, cy));
  }
  placeWren(game, centre, { dx: 0, dy: -1 });
  game.oil = 100;
  game.brightBackdrop = true; // the whole court lamplit behind the title
  game.screen = SCREEN.TITLE;
}

function stageMidRun(game, levelIndex, fraction, stats) {
  game.loadLevel(levelIndex);
  const route = [game.court.start, ...game.court.solution];
  const at = Math.min(route.length - 2, Math.floor(route.length * fraction));
  const walked = route.slice(0, at + 1);
  revealAlong(game, walked, 3);
  const here = route[at];
  const next = route[at + 1];
  placeWren(game, here, { dx: Math.sign(next.x - here.x), dy: Math.sign(next.y - here.y) });
  Object.assign(game, stats);
  game.screen = SCREEN.PLAY;
  game.frozen = true;
  return { route, at };
}

/** Set `game` to the named screenshot scene. Unknown names give the cover. */
export function stageShot(game, name) {
  game.clock = 3.2;
  if (name === 'sluice') {
    const { route, at } = stageMidRun(game, 2, 0.58, {
      levelTime: 84.3, totalTime: 296.7, totalSteps: 412, levelSteps: 137,
      deaths: 1, oil: 63, chalk: 6, keysHeld: 1,
    });
    game.court.doors[0].open = true;
    game.court.keys[0].taken = true;
    // The gate's glow at the edge of sight, and its sun inked on the map.
    game.explored.add(keyOf(game.court.exit.x, game.court.exit.y));
    game.seenExit = true;
    const ahead = route[Math.min(route.length - 1, at + 5)];
    stageWarden(game, ahead, route[at]);
    // Frame Wren and the Dawn Gate's glow together.
    game.camera.x = route[at].x + (game.court.exit.x - route[at].x) * 0.34;
    game.camera.y = route[at].y + (game.court.exit.y - route[at].y) * 0.34;
    const mark = route[Math.max(0, at - 9)];
    game.chalkMarks.add(keyOf(mark.x, mark.y));
    game.announce('The sluice gate is shut — wait for its hour.', 99);
    return;
  }
  if (name === 'court') {
    const { route, at } = stageMidRun(game, 3, 0.66, {
      levelTime: 151.8, totalTime: 512.4, totalSteps: 689, levelSteps: 203,
      deaths: 2, oil: 47, chalk: 4, keysHeld: 2,
    });
    revealAlong(game, route, 3); // most of the court charted by now
    game.court.doors[0].open = true;
    game.court.doors[1].open = true;
    game.court.keys[0].taken = true;
    game.court.keys[1].taken = true;
    game.seenExit = true;
    game.explored.add(keyOf(game.court.exit.x, game.court.exit.y));
    for (const back of [6, 14, 23, 34]) {
      const mark = route[Math.max(0, at - back)];
      if (mark) game.chalkMarks.add(keyOf(mark.x, mark.y));
    }
    game.compassUntil = game.clock + 2.2; // needle swinging to the gate
    const ahead = route[Math.min(route.length - 1, at + 6)];
    stageWarden(game, ahead, route[at], 0.2);
    // The other wardens patrol far behind her, not clustered at the gate.
    game.wardens.slice(1).forEach((warden, i) => {
      const post = route[Math.max(0, at - 26 - i * 18)];
      warden.x = post.x;
      warden.y = post.y;
      warden.cellX = post.x;
      warden.cellY = post.y;
      warden.alert = 0;
    });
    // Wren is near the court's north rim; frame the maze, not the abyss.
    game.camera.y = Math.min(game.maze.height - 6, route[at].y + 3.2);
    game.camera.x = route[at].x - 1.2;
    game.announce('A brass key! The Dawn Gate is one door closer.', 99);
    return;
  }
  if (name === 'dawn') {
    const { route } = stageMidRun(game, 4, 0.97, {
      levelTime: 238.6, totalTime: 764.1, totalSteps: 1046, levelSteps: 268,
      deaths: 3, oil: 58, chalk: 3, keysHeld: 0,
    });
    revealAlong(game, route, 6); // a finished court, charted nearly whole
    placeWren(game, game.court.exit, { dx: 0, dy: -1 });
    game.seenExit = true;
    game.results = [
      { level: 0, time: 52.4, steps: 121, deaths: 0 },
      { level: 1, time: 104.7, steps: 188, deaths: 1 },
      { level: 2, time: 178.3, steps: 226, deaths: 1 },
      { level: 3, time: 190.1, steps: 243, deaths: 1 },
      { level: 4, time: 238.6, steps: 268, deaths: 0 },
    ];
    game.best = { total: 764.1 };
    game.screen = SCREEN.VICTORY;
    return;
  }
  // cover: the title over a fully lamplit court
  stageTitleBackdrop(game);
  game.frozen = true;
}
