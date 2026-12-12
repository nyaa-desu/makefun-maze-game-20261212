// Entry point: wires input, simulation, rendering and sound together, and
// routes clicks and keys between the title, menus and the courts. The
// ?shot= scenes freeze a staged state for screenshots; normal play runs the
// full loop at the display's refresh rate with a clamped timestep.

import { VIEW } from './config.js';
import { Game, SCREEN } from './state.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { makeCamera, renderWorld } from './render.js';
import {
  buttons, drawClear, drawHow, drawLevels, drawPanel, drawPause,
  drawTitle, drawToast, drawVictory,
} from './hud.js';
import { stageShot, stageTitleBackdrop } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const game = new Game();
const input = new Input(canvas, VIEW);
const sound = new SoundBank();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(game, shot);
} else {
  stageTitleBackdrop(game);
}

function announceStatus() {
  if (status) {
    status.textContent =
      game.screen === SCREEN.PLAY
        ? `${game.level.name}. Oil ${Math.ceil(game.oil)} percent, ${game.keysHeld} brass keys held.`
        : 'Wren and the Sunken Court — title screen.';
  }
}

function beginAt(levelIndex) {
  game.totalTime = 0;
  game.totalSteps = 0;
  game.deaths = 0;
  game.results = [];
  game.levelDeaths = 0;
  game.loadLevel(levelIndex);
  game.screen = SCREEN.PLAY;
  game.announce(game.level.keeper);
  sound.play('gate');
}

function handleButton(id) {
  if (id === 'begin') beginAt(0);
  else if (id === 'how') game.screen = SCREEN.HOW;
  else if (id === 'levels') game.screen = SCREEN.LEVELS;
  else if (id === 'back') {
    stageTitleBackdrop(game);
  } else if (id.startsWith('level-')) beginAt(Number(id.slice(6)));
  else if (id === 'resume') game.screen = SCREEN.PLAY;
  else if (id === 'restart') game.restartLevel();
  else if (id === 'quit') stageTitleBackdrop(game);
  else if (id === 'next') game.nextLevel();
  else if (id === 'again') beginAt(0);
}

function handleClick(click) {
  sound.unlock();
  // Menu buttons first; they were registered by the last drawn frame.
  for (const b of buttons) {
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      sound.play('click');
      handleButton(b.id);
      return;
    }
  }
  if (game.screen !== SCREEN.PLAY) return;
  if (click.x >= VIEW.fieldWidth) return; // clicks on the parchment panel
  const cam = makeCamera(game);
  const cell = cam.toCell(click.x, click.y);
  if (cell.x >= 0 && cell.y >= 0 && cell.x < game.maze.width && cell.y < game.maze.height) {
    game.walkTo(cell.x, cell.y);
  }
}

function handleAction(action) {
  sound.unlock();
  if (action === 'mute') {
    const muted = sound.toggleMute();
    game.announce(muted ? 'Sound off.' : 'Sound on.', 1.6);
    return;
  }
  if (game.screen === SCREEN.PLAY) {
    if (action === 'chalk') game.dropChalk();
    else if (action === 'compass') game.pulseCompass();
    else if (action === 'pause') game.screen = SCREEN.PAUSE;
    else if (action === 'restart') game.restartLevel();
  } else if (game.screen === SCREEN.PAUSE) {
    if (action === 'pause' || action === 'confirm') game.screen = SCREEN.PLAY;
    else if (action === 'restart') game.restartLevel();
  } else if (game.screen === SCREEN.TITLE && action === 'confirm') {
    beginAt(0);
  } else if (game.screen === SCREEN.CLEAR && action === 'confirm') {
    game.nextLevel();
  } else if (game.screen === SCREEN.VICTORY && action === 'confirm') {
    beginAt(0);
  } else if ((game.screen === SCREEN.HOW || game.screen === SCREEN.LEVELS) && action === 'pause') {
    stageTitleBackdrop(game);
  }
}

function draw() {
  buttons.length = 0;
  const menu = game.screen === SCREEN.TITLE || game.screen === SCREEN.HOW || game.screen === SCREEN.LEVELS;
  renderWorld(ctx, game, menu);
  if (!menu) {
    drawPanel(ctx, game);
    drawToast(ctx, game);
  }
  if (game.screen === SCREEN.TITLE) drawTitle(ctx, game, input.mouse);
  else if (game.screen === SCREEN.HOW) drawHow(ctx, game, input.mouse);
  else if (game.screen === SCREEN.LEVELS) drawLevels(ctx, game, input.mouse);
  else if (game.screen === SCREEN.PAUSE) drawPause(ctx, game, input.mouse);
  else if (game.screen === SCREEN.CLEAR) drawClear(ctx, game, input.mouse);
  else if (game.screen === SCREEN.VICTORY) drawVictory(ctx, game, input.mouse);
}

let last = performance.now();
let statusTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const action of input.drainActions()) handleAction(action);
  for (const click of input.drainClicks()) handleClick(click);
  if (!game.frozen) {
    if (game.screen === SCREEN.TITLE || game.screen === SCREEN.HOW || game.screen === SCREEN.LEVELS) {
      // Slow drift across the backdrop court behind the menus.
      game.clock += dt;
      game.camera.x = game.maze.width / 2 + Math.sin(game.clock * 0.07) * 2.4;
      game.camera.y = game.maze.height / 2 + Math.cos(game.clock * 0.05) * 1.6;
      game.player.x = game.camera.x;
      game.player.y = game.camera.y;
    } else {
      game.update(dt, { dir: input.dir, sprint: input.sprint });
    }
    for (const event of game.events.splice(0)) sound.play(event);
    statusTimer -= dt;
    if (statusTimer <= 0) {
      statusTimer = 2;
      announceStatus();
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
