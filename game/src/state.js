// Game state and simulation: Wren's movement through the court, lantern oil,
// keys and doors, chalk, the compass pulse, sluice timers, crumbling floors
// and the Pale Wardens on patrol. Rendering reads this state; input feeds it.

import { TUNING } from './config.js';
import { LEVELS } from './levels.js';
import { DIRS, generateCourt, findPath, keyOf } from './maze.js';

export const SCREEN = { TITLE: 'title', HOW: 'how', LEVELS: 'levels', PLAY: 'play', PAUSE: 'pause', CLEAR: 'clear', VICTORY: 'victory' };

const BEST_KEY = 'wren-sunken-court-best';

export function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    /* private mode: best times simply do not persist */
  }
}

export class Game {
  constructor() {
    this.screen = SCREEN.TITLE;
    this.levelIndex = 0;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.deaths = 0;
    this.results = [];
    this.best = loadBest();
    this.events = []; // sound / toast cues drained by main each frame
    this.toast = '';
    this.toastUntil = 0;
    this.clock = 0; // always-running animation clock
    this.frozen = false; // screenshot staging freezes the simulation
    this.loadLevel(0, 'title-backdrop');
  }

  get level() {
    return LEVELS[this.levelIndex];
  }

  /** Generate a court and reset Wren to its entrance with a full lantern. */
  loadLevel(index, seedSuffix = 'run') {
    this.levelIndex = index;
    const court = generateCourt(this.level, `sunken-court-${index}-${seedSuffix}`);
    this.court = court;
    this.maze = court.maze;
    this.player = {
      x: court.start.x, y: court.start.y, // float cell coordinates
      cellX: court.start.x, cellY: court.start.y,
      target: null, // next cell centre being walked to
      facing: { dx: 0, dy: -1 },
      moving: false,
      bump: 0,
    };
    this.path = []; // click-to-walk queue of cells
    this.explored = new Set();
    this.seenExit = false;
    this.seenKeys = new Set();
    this.keysHeld = 0;
    this.oil = TUNING.oilMax;
    this.chalk = TUNING.chalkStart;
    this.chalkMarks = new Set();
    this.stamina = TUNING.staminaMax;
    this.levelTime = 0;
    this.levelSteps = 0;
    this.levelDeaths = 0;
    this.brightBackdrop = false;
    this.compassUntil = -1;
    this.crumbled = new Set();
    this.wardens = court.wardens.map((w) => ({
      x: w.x, y: w.y, cellX: w.x, cellY: w.y, home: w.home,
      path: [], facing: { dx: 0, dy: 1 }, alert: 0, wait: 0,
    }));
    this.camera = { x: this.player.x, y: this.player.y };
    this.reveal();
  }

  startRun() {
    this.totalTime = 0;
    this.totalSteps = 0;
    this.deaths = 0;
    this.results = [];
    this.loadLevel(0);
    this.screen = SCREEN.PLAY;
    this.announce(this.level.keeper);
  }

  announce(text, seconds = 4.5) {
    this.toast = text;
    this.toastUntil = this.clock + seconds;
  }

  /** Cells currently impassable: shut doors and crumbled floors. */
  blockedCells(forWarden = false) {
    const blocked = new Set(this.crumbled);
    for (const door of this.court.doors) {
      if (!door.open) blocked.add(keyOf(door.x, door.y));
    }
    if (!forWarden && this.keysHeld > 0) {
      // Holding a brass key, Wren may path through the next shut door.
      const next = this.court.doors.find((d) => !d.open);
      if (next) blocked.delete(keyOf(next.x, next.y));
    }
    return blocked;
  }

  /** Passages barred right now by a closed sluice gate. */
  closedSluiceEdges() {
    const edges = new Set();
    for (const s of this.court.sluices) {
      if (!this.sluiceOpen(s)) {
        edges.add(`${s.x},${s.y}>${s.nx},${s.ny}`);
        edges.add(`${s.nx},${s.ny}>${s.x},${s.y}`);
      }
    }
    return edges;
  }

  sluiceOpen(sluice) {
    const t = ((this.levelTime / TUNING.sluicePeriod) + sluice.phase) % 1;
    return t > TUNING.sluiceClosedFor / TUNING.sluicePeriod;
  }

  /** Mark everything inside the lantern's memory radius as explored. */
  reveal() {
    const { x, y } = this.player;
    const r = TUNING.memoryRadius;
    for (let cy = Math.floor(y - r); cy <= Math.ceil(y + r); cy++) {
      for (let cx = Math.floor(x - r); cx <= Math.ceil(x + r); cx++) {
        if (cx < 0 || cy < 0 || cx >= this.maze.width || cy >= this.maze.height) continue;
        if (Math.hypot(cx - x, cy - y) <= r) this.explored.add(keyOf(cx, cy));
      }
    }
    if (this.explored.has(keyOf(this.court.exit.x, this.court.exit.y))) this.seenExit = true;
    this.court.keys.forEach((key, i) => {
      if (!key.taken && this.explored.has(keyOf(key.x, key.y))) this.seenKeys.add(i);
    });
  }

  /** Can Wren step from her cell in this direction right now? */
  canStep(dir) {
    const p = this.player;
    const cell = this.maze.cells[p.cellY][p.cellX];
    if (cell.walls & dir.wall) return 'wall';
    const nx = p.cellX + dir.dx;
    const ny = p.cellY + dir.dy;
    if (nx < 0 || ny < 0 || nx >= this.maze.width || ny >= this.maze.height) return 'wall';
    if (this.crumbled.has(keyOf(nx, ny))) return 'hole';
    if (this.closedSluiceEdges().has(`${p.cellX},${p.cellY}>${nx},${ny}`)) return 'sluice';
    const door = this.court.doors.find((d) => !d.open && d.x === nx && d.y === ny);
    if (door) return this.keysHeld > 0 ? 'door' : 'locked';
    return 'open';
  }

  /** Begin walking into the neighbouring cell in `dir`, if passable. */
  stepToward(dir) {
    const p = this.player;
    p.facing = { dx: dir.dx, dy: dir.dy };
    const verdict = this.canStep(dir);
    if (verdict === 'wall' || verdict === 'hole') {
      p.bump = 1;
      this.events.push('bump');
      return false;
    }
    if (verdict === 'locked') {
      this.announce('A brass door. It wants a key.', 2.2);
      this.events.push('locked');
      return false;
    }
    if (verdict === 'sluice') {
      this.announce('The sluice gate is shut — wait for its hour.', 2.2);
      this.events.push('locked');
      return false;
    }
    if (verdict === 'door') {
      const door = this.court.doors.find((d) => !d.open && d.x === p.cellX + dir.dx && d.y === p.cellY + dir.dy);
      door.open = true;
      this.keysHeld -= 1;
      this.announce('The brass key turns. The way down opens.', 2.6);
      this.events.push('door');
    }
    p.target = { x: p.cellX + dir.dx, y: p.cellY + dir.dy };
    p.moving = true;
    return true;
  }

  /** Click-to-walk: pathfind to a cell (or step toward it if adjacent). */
  walkTo(tx, ty) {
    const p = this.player;
    if (tx === p.cellX && ty === p.cellY) return;
    const path = findPath(this.maze, p.cellX, p.cellY, tx, ty, this.blockedCells(), this.closedSluiceEdges());
    if (path && path.length > 0) {
      this.path = path;
      this.events.push('click');
    } else {
      this.announce('No way through that Wren can see.', 1.8);
    }
  }

  dropChalk() {
    const k = keyOf(this.player.cellX, this.player.cellY);
    if (this.chalkMarks.has(k)) return;
    if (this.chalk <= 0) {
      this.announce('No chalk left. Trust the map.', 2);
      return;
    }
    this.chalk -= 1;
    this.chalkMarks.add(k);
    this.events.push('chalk');
  }

  pulseCompass() {
    if (this.clock < this.compassUntil) return;
    if (this.oil <= TUNING.compassCost + 1) {
      this.announce('Too little oil to burn on the compass.', 2);
      return;
    }
    this.oil -= TUNING.compassCost;
    this.compassUntil = this.clock + TUNING.compassSeconds;
    this.events.push('compass');
  }

  /** Wren arrives at a new cell: count the step, gather what lies there. */
  arrive() {
    const p = this.player;
    const left = { x: p.cellX, y: p.cellY };
    p.cellX = p.target.x;
    p.cellY = p.target.y;
    p.target = null;
    p.moving = false;
    this.levelSteps += 1;
    this.totalSteps += 1;
    this.events.push('step');
    // A cracked floor gives way once Wren's weight leaves it.
    const leftCell = this.maze.cells[left.y][left.x];
    if (leftCell.cracked && !this.crumbled.has(keyOf(left.x, left.y))) {
      this.crumbled.add(keyOf(left.x, left.y));
      this.announce('The cracked floor crumbles behind you.', 2.2);
      this.events.push('crumble');
    }
    for (const key of this.court.keys) {
      if (!key.taken && key.x === p.cellX && key.y === p.cellY) {
        key.taken = true;
        this.keysHeld += 1;
        this.announce('A brass key! The Dawn Gate is one door closer.', 2.8);
        this.events.push('key');
      }
    }
    for (const flask of this.court.flasks) {
      if (!flask.taken && flask.x === p.cellX && flask.y === p.cellY) {
        flask.taken = true;
        this.oil = Math.min(TUNING.oilMax, this.oil + TUNING.oilFlask);
        this.announce('Lamp oil. The light steadies.', 2.2);
        this.events.push('oil');
      }
    }
    this.reveal();
    if (p.cellX === this.court.exit.x && p.cellY === this.court.exit.y) this.clearLevel();
  }

  clearLevel() {
    const result = {
      level: this.levelIndex,
      time: this.levelTime,
      steps: this.levelSteps,
      deaths: this.levelDeaths || 0,
    };
    this.results.push(result);
    const bestKey = `court-${this.levelIndex}`;
    if (!this.best[bestKey] || result.time < this.best[bestKey]) {
      this.best[bestKey] = result.time;
      saveBest(this.best);
    }
    this.events.push('gate');
    this.screen = this.levelIndex >= LEVELS.length - 1 ? SCREEN.VICTORY : SCREEN.CLEAR;
    if (this.screen === SCREEN.VICTORY) {
      if (!this.best.total || this.totalTime < this.best.total) {
        this.best.total = this.totalTime;
        saveBest(this.best);
      }
    }
  }

  nextLevel() {
    this.levelDeaths = 0;
    this.loadLevel(this.levelIndex + 1);
    this.screen = SCREEN.PLAY;
    this.announce(this.level.keeper);
  }

  /** Caught by a warden, or the oil died: back to the court entrance. */
  fail(reason) {
    this.deaths += 1;
    this.levelDeaths = (this.levelDeaths || 0) + 1;
    const keep = {
      explored: this.explored,
      seenExit: this.seenExit,
      seenKeys: this.seenKeys,
      chalkMarks: this.chalkMarks,
      chalk: this.chalk,
      time: this.levelTime,
      steps: this.levelSteps,
      deaths: this.levelDeaths,
    };
    const openedDoors = this.court.doors.map((d) => d.open);
    const takenKeys = this.court.keys.map((k) => k.taken);
    const takenFlasks = this.court.flasks.map((f) => f.taken);
    const held = this.keysHeld;
    this.loadLevel(this.levelIndex);
    // The court remembers: map, chalk, opened doors and gathered keys persist;
    // only Wren's place and her lantern are reset. That is the cost of a
    // wrong turn — time, oil and pride, not the whole run.
    this.explored = keep.explored;
    this.seenExit = keep.seenExit;
    this.seenKeys = keep.seenKeys;
    this.chalkMarks = keep.chalkMarks;
    this.chalk = keep.chalk;
    this.levelTime = keep.time;
    this.levelSteps = keep.steps;
    this.levelDeaths = keep.deaths;
    this.court.doors.forEach((d, i) => { d.open = openedDoors[i]; });
    this.court.keys.forEach((k, i) => { k.taken = takenKeys[i]; });
    this.court.flasks.forEach((f, i) => { f.taken = takenFlasks[i]; });
    this.keysHeld = held;
    this.oil = Math.max(38, TUNING.oilMax - TUNING.caughtOilPenalty);
    this.reveal();
    this.announce(
      reason === 'warden'
        ? 'The Pale Warden lays a cold hand on your shoulder. Back to the entrance.'
        : 'The lantern dies. You feel your way back to the entrance in the dark.',
      4,
    );
    this.events.push(reason === 'warden' ? 'caught' : 'dark');
  }

  restartLevel() {
    this.levelDeaths = 0;
    this.loadLevel(this.levelIndex);
    this.screen = SCREEN.PLAY;
    this.announce(this.level.keeper);
  }

  /** One simulation step. `input` = {dir, sprint} from the input module. */
  update(dt, input) {
    this.clock += dt;
    if (this.screen !== SCREEN.PLAY || this.frozen) return;
    this.levelTime += dt;
    this.totalTime += dt;
    const p = this.player;

    // --- movement: glide cell to cell, buffered direction at each centre
    const sprinting = input.sprint && this.stamina > 1 && (p.moving || input.dir);
    if (sprinting) this.stamina = Math.max(0, this.stamina - TUNING.staminaDrain * dt);
    else this.stamina = Math.min(TUNING.staminaMax, this.stamina + TUNING.staminaRegen * dt);
    const here = this.maze.cells[p.cellY][p.cellX];
    let speed = sprinting ? TUNING.sprintSpeed : TUNING.walkSpeed;
    if (here.deep) speed *= TUNING.deepWaterSpeed;

    if (!p.moving) {
      if (input.dir) {
        this.path = [];
        this.stepToward(input.dir);
      } else if (this.path.length > 0) {
        const next = this.path[0];
        const dir = DIRS.find((d) => p.cellX + d.dx === next.x && p.cellY + d.dy === next.y);
        if (dir && this.stepToward(dir)) this.path.shift();
        else this.path = [];
      }
    }
    if (p.moving && p.target) {
      const dx = p.target.x - p.x;
      const dy = p.target.y - p.y;
      const dist = Math.hypot(dx, dy);
      const travel = speed * dt;
      if (travel >= dist) {
        p.x = p.target.x;
        p.y = p.target.y;
        this.arrive();
        // Keep flowing: held direction first, then the click-path.
        if (this.screen === SCREEN.PLAY) {
          if (input.dir) this.stepToward(input.dir);
          else if (this.path.length > 0) {
            const next = this.path[0];
            const dir = DIRS.find((d) => p.cellX + d.dx === next.x && p.cellY + d.dy === next.y);
            if (dir && this.stepToward(dir)) this.path.shift();
            else this.path = [];
          }
        }
      } else {
        p.x += (dx / dist) * travel;
        p.y += (dy / dist) * travel;
      }
      this.reveal();
    }
    p.bump = Math.max(0, p.bump - dt * 6);

    // --- lantern oil: the price of every wrong turn
    const drain = here.deep ? TUNING.oilDrainDeep : TUNING.oilDrain;
    this.oil -= drain * dt;
    if (this.oil <= 0) {
      this.oil = 0;
      this.fail('dark');
      return;
    }

    this.updateWardens(dt);

    // --- camera eases after Wren
    const ease = 1 - Math.exp(-dt * 5.5);
    this.camera.x += (p.x - this.camera.x) * ease;
    this.camera.y += (p.y - this.camera.y) * ease;
  }

  /** Wardens patrol between far cells; sight cones and capture live here. */
  updateWardens(dt) {
    const p = this.player;
    for (const w of this.wardens) {
      if (w.wait > 0) {
        w.wait -= dt;
      } else {
        if (w.path.length === 0) {
          // Choose a new patrol post: a random explored-or-not far cell.
          const tx = Math.floor(Math.random() * this.maze.width);
          const ty = Math.floor(Math.random() * this.maze.height);
          const path = findPath(this.maze, w.cellX, w.cellY, tx, ty, this.blockedCells(true));
          if (path && path.length > 4) w.path = path;
          else w.wait = 0.6;
        }
        const next = w.path[0];
        if (next) {
          const dx = next.x - w.x;
          const dy = next.y - w.y;
          const dist = Math.hypot(dx, dy);
          const travel = TUNING.wardenSpeed * dt;
          if (dist > 0.01) w.facing = { dx: dx / dist, dy: dy / dist };
          if (travel >= dist) {
            w.x = next.x;
            w.y = next.y;
            w.cellX = next.x;
            w.cellY = next.y;
            w.path.shift();
            if (w.path.length === 0) w.wait = 1.2;
          } else {
            w.x += (dx / dist) * travel;
            w.y += (dy / dist) * travel;
          }
        }
      }
      // Sight: inside the cone, within range, with corridor line of sight.
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const dist = Math.hypot(dx, dy);
      const dot = dist > 0.01 ? (dx * w.facing.dx + dy * w.facing.dy) / dist : 1;
      const sees = dist <= TUNING.wardenSight && dot > 0.55 && this.lineOfSight(w, p);
      w.alert = sees ? Math.min(1, w.alert + dt * 2.4) : Math.max(0, w.alert - dt * 1.4);
      if (dist <= TUNING.wardenCatch || (sees && w.alert >= 1 && dist <= 1.6)) {
        this.fail('warden');
        return;
      }
    }
  }

  /** Sample along the segment; a wall crossing blocks the warden's view. */
  lineOfSight(a, b) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 4);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const cx = Math.round(x);
      const cy = Math.round(y);
      if (cx < 0 || cy < 0 || cx >= this.maze.width || cy >= this.maze.height) return false;
      // Near a cell border, the wall on that border decides.
      const fx = x - cx;
      const fy = y - cy;
      const cell = this.maze.cells[cy][cx];
      if (fx > 0.42 && cell.walls & 2) return false;
      if (fx < -0.42 && cell.walls & 8) return false;
      if (fy > 0.42 && cell.walls & 4) return false;
      if (fy < -0.42 && cell.walls & 1) return false;
    }
    return true;
  }
}
