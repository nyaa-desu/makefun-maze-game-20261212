// Maze generation and pathfinding. A court is a grid of cells; each cell
// stores a wall bitmask (N/E/S/W). Courts are carved with a recursive
// backtracker, then "braided" — a few dead-end walls knocked through so
// there is more than one route and a warden can be dodged around a loop.
// Brass doors sit on the solution path; each key is placed in the region
// reachable before its door, so every court is solvable in key order.

import { Random } from './random.js';

export const WALL = { N: 1, E: 2, S: 4, W: 8 };
export const DIRS = [
  { name: 'N', dx: 0, dy: -1, wall: WALL.N, opposite: WALL.S },
  { name: 'E', dx: 1, dy: 0, wall: WALL.E, opposite: WALL.W },
  { name: 'S', dx: 0, dy: 1, wall: WALL.S, opposite: WALL.N },
  { name: 'W', dx: -1, dy: 0, wall: WALL.W, opposite: WALL.E },
];

export const keyOf = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.width && y < maze.height;

/** Carve a perfect maze, then braid loops into it. Returns the cell grid. */
function carveCells(level, rng) {
  const { width, height } = level;
  const cells = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) row.push({ x, y, walls: 15, deep: false, cracked: false });
    cells.push(row);
  }
  const visited = new Set([keyOf(0, 0)]);
  const stack = [cells[0][0]];
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < width && ny < height && !visited.has(keyOf(nx, ny));
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    const next = cells[cell.y + dir.dy][cell.x + dir.dx];
    cell.walls &= ~dir.wall;
    next.walls &= ~dir.opposite;
    visited.add(keyOf(next.x, next.y));
    stack.push(next);
  }
  // Braiding: knock through walls at dead ends to create loops.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cell = cells[y][x];
      const open = DIRS.filter((d) => !(cell.walls & d.wall)).length;
      if (open !== 1 || !rng.chance(level.braid)) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return cell.walls & d.wall && nx >= 0 && ny >= 0 && nx < width && ny < height;
      });
      if (closed.length === 0) continue;
      const dir = rng.pick(closed);
      cell.walls &= ~dir.wall;
      cells[y + dir.dy][x + dir.dx].walls &= ~dir.opposite;
    }
  }
  return cells;
}

/**
 * Breadth-first distances from (sx, sy). `blocked` is a Set of "x,y" cells
 * that cannot be entered (locked doors, crumbled floors); `edges` optionally
 * blocks specific passages (closed sluices) as "x,y>nx,ny".
 */
export function bfsDistances(maze, sx, sy, blocked = new Set(), edges = null) {
  const dist = new Map([[keyOf(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(keyOf(cur.x, cur.y));
    for (const dir of DIRS) {
      if (maze.cells[cur.y][cur.x].walls & dir.wall) continue;
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      const k = keyOf(nx, ny);
      if (dist.has(k) || blocked.has(k)) continue;
      if (edges && edges.has(`${cur.x},${cur.y}>${nx},${ny}`)) continue;
      dist.set(k, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/** Shortest path (list of cells, start excluded) or null when unreachable. */
export function findPath(maze, sx, sy, tx, ty, blocked = new Set(), edges = null) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map([[keyOf(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const dir of DIRS) {
      if (maze.cells[cur.y][cur.x].walls & dir.wall) continue;
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      const k = keyOf(nx, ny);
      if (prev.has(k) || blocked.has(k)) continue;
      if (edges && edges.has(`${cur.x},${cur.y}>${nx},${ny}`)) continue;
      prev.set(k, cur);
      if (nx === tx && ny === ty) {
        const path = [];
        let node = { x: nx, y: ny };
        while (node && !(node.x === sx && node.y === sy)) {
          path.push(node);
          node = prev.get(keyOf(node.x, node.y));
        }
        return path.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** The farthest cell in a distance map, optionally preferring dead ends. */
function farthestCell(maze, dist, taken, preferDeadEnd, rng) {
  let best = null;
  let bestScore = -1;
  for (const [k, d] of dist) {
    if (taken.has(k)) continue;
    const [x, y] = k.split(',').map(Number);
    const open = DIRS.filter((dir) => !(maze.cells[y][x].walls & dir.wall)).length;
    const score = d + (preferDeadEnd && open === 1 ? 6 : 0) + rng.next() * 2;
    if (score > bestScore) {
      bestScore = score;
      best = { x, y, dist: d };
    }
  }
  return best;
}

/**
 * Generate one court: maze, start, Dawn Gate, ordered keys and doors, oil
 * flasks, deep water, cracked floors, sluice gates and warden patrol posts.
 */
export function generateCourt(level, seed) {
  const rng = new Random(seed);
  const cells = carveCells(level, rng);
  const maze = { width: level.width, height: level.height, cells };
  const start = { x: 0, y: level.height - 1 };
  const taken = new Set([keyOf(start.x, start.y)]);

  // The Dawn Gate is the cell farthest (by corridor) from where Wren enters.
  const fromStart = bfsDistances(maze, start.x, start.y);
  const exit = farthestCell(maze, fromStart, taken, false, rng);
  taken.add(keyOf(exit.x, exit.y));
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y) || [];

  // Doors stand on the solution path, spaced along it; key i hides in the
  // region reachable after opening doors before i but not door i itself.
  const doors = [];
  const keys = [];
  for (let i = 0; i < level.keys; i++) {
    const at = Math.floor(((i + 1) / (level.keys + 1)) * solution.length);
    let cell = solution[Math.min(at, solution.length - 1)];
    let guard = 0;
    while (cell && taken.has(keyOf(cell.x, cell.y)) && guard < solution.length) {
      cell = solution[(at + ++guard) % solution.length];
    }
    if (!cell) break;
    doors.push({ x: cell.x, y: cell.y, open: false, order: i });
    taken.add(keyOf(cell.x, cell.y));
  }
  for (let i = 0; i < doors.length; i++) {
    const blocked = new Set(doors.slice(i).map((d) => keyOf(d.x, d.y)));
    const region = bfsDistances(maze, start.x, start.y, blocked);
    const spot = farthestCell(maze, region, taken, true, rng);
    if (spot) {
      keys.push({ x: spot.x, y: spot.y, taken: false, order: i });
      taken.add(keyOf(spot.x, spot.y));
    }
  }

  // Oil flasks in dead ends and far corners, away from the solution's spine.
  const flasks = [];
  for (let i = 0; i < level.flasks; i++) {
    const spot = farthestCell(maze, fromStart, taken, true, rng);
    if (!spot) break;
    flasks.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(keyOf(spot.x, spot.y));
  }

  // Deep water floods scattered cells; cracked floors hide in dead ends so
  // crumbling can never seal the only way through.
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      if (taken.has(keyOf(x, y))) continue;
      if (rng.chance(level.deepWater)) cells[y][x].deep = true;
    }
  }
  let crackedLeft = level.cracked;
  const deadEnds = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      const open = DIRS.filter((d) => !(cells[y][x].walls & d.wall)).length;
      if (open === 1 && !taken.has(keyOf(x, y))) deadEnds.push(cells[y][x]);
    }
  }
  rng.shuffle(deadEnds);
  for (const cell of deadEnds) {
    if (crackedLeft-- <= 0) break;
    cell.cracked = true;
    cell.deep = false;
  }

  // Sluice gates bar random open passages; they cycle, so they delay rather
  // than deny. Each has its own phase so the court never locks all at once.
  const sluices = [];
  const passages = [];
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      for (const dir of [DIRS[1], DIRS[2]]) {
        if (cells[y][x].walls & dir.wall) continue;
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        if (inBounds(maze, nx, ny)) passages.push({ x, y, nx, ny });
      }
    }
  }
  rng.shuffle(passages);
  for (const p of passages.slice(0, level.sluices)) {
    sluices.push({ ...p, phase: rng.next() });
  }

  // Wardens post far from the entrance, spread apart from one another.
  const wardens = [];
  for (let i = 0; i < level.wardens; i++) {
    const spot = farthestCell(maze, fromStart, taken, false, rng);
    if (!spot) break;
    wardens.push({ x: spot.x, y: spot.y, home: { x: spot.x, y: spot.y } });
    taken.add(keyOf(spot.x, spot.y));
  }

  return { maze, start, exit: { x: exit.x, y: exit.y }, solution, doors, keys, flasks, sluices, wardens, rng };
}
