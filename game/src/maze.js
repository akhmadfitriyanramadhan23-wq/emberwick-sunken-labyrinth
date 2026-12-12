// Maze generation and navigation: recursive-backtracker labyrinths with braided
// loops, breadth-first pathfinding for wardens, and line-of-sight raycasts.
import { makeRng, rngShuffle } from './random.js';

export const TILE = { WALL: 0, FLOOR: 1, DOOR: 2, EXIT: 3 };

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const grid = new Uint8Array(cols * rows).fill(TILE.WALL);
  const idx = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  grid[idx(1, 1)] = TILE.FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[idx(nx, ny)] === TILE.WALL;
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    grid[idx(cx + dx / 2, cy + dy / 2)] = TILE.FLOOR;
    grid[idx(cx + dx, cy + dy)] = TILE.FLOOR;
    stack.push([cx + dx, cy + dy]);
  }
  // Braid: knock through some walls so chases have loops and wrong turns cost
  // time instead of ending the run in a single dead end.
  const braid = Math.floor(cols * rows * 0.045);
  for (let i = 0; i < braid; i++) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (grid[idx(x, y)] !== TILE.WALL) continue;
    const horiz = grid[idx(x - 1, y)] === TILE.FLOOR && grid[idx(x + 1, y)] === TILE.FLOOR;
    const vert = grid[idx(x, y - 1)] === TILE.FLOOR && grid[idx(x, y + 1)] === TILE.FLOOR;
    if (horiz !== vert) grid[idx(x, y)] = TILE.FLOOR;
  }
  return grid;
}

export function bfsDistances(grid, cols, rows, sx, sy, passable) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % cols, cy = (cur / cols) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (dist[ni] !== -1 || !passable(grid[ni], nx, ny)) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

export function bfsPath(grid, cols, rows, sx, sy, tx, ty, passable) {
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [sy * cols + sx];
  prev[sy * cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % cols, cy = (cur / cols) | 0;
    if (cx === tx && cy === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (prev[ni] !== -2 || !passable(grid[ni], nx, ny)) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * cols + tx;
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) path.push([cur % cols, (cur / cols) | 0]);
  path.reverse();
  path.shift();
  return path;
}

export function hasLineOfSight(grid, cols, rows, ax, ay, bx, by) {
  const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = Math.floor(ax + (bx - ax) * t);
    const y = Math.floor(ay + (by - ay) * t);
    if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
    if (grid[y * cols + x] === TILE.WALL) return false;
  }
  return true;
}

export function farthestFloor(grid, cols, rows, dist, taken, minDist) {
  let best = null, bestScore = -1;
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    const i = y * cols + x;
    if (grid[i] !== TILE.FLOOR || dist[i] < minDist || taken.has(i)) continue;
    // Prefer dead ends and far corners: keys should be worth finding.
    let walls = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid[(y + dy) * cols + x + dx] === TILE.WALL) walls++;
    const score = dist[i] * 2 + walls * 7;
    if (score > bestScore) { bestScore = score; best = [x, y]; }
  }
  return best;
}

export function scatterFloors(grid, cols, rows, dist, taken, count, rng, minDist) {
  const spots = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
    const i = y * cols + x;
    if (grid[i] === TILE.FLOOR && dist[i] >= minDist && !taken.has(i)) spots.push([x, y]);
  }
  const shuffled = rngShuffle(rng, spots);
  const chosen = [];
  for (const spot of shuffled) {
    if (chosen.length >= count) break;
    if (chosen.some(([x, y]) => Math.abs(x - spot[0]) + Math.abs(y - spot[1]) < 3)) continue;
    chosen.push(spot);
    taken.add(spot[1] * cols + spot[0]);
  }
  return chosen;
}
