// World state: one run of six levels, each level's maze, keys, coloured doors,
// loot, traps, wardens, fog-of-war memory and the event log the HUD narrates.
import { LEVELS, KEY_COLOURS, BOONS } from './config.js';
import { TILE, generateMaze, bfsDistances, farthestFloor, scatterFloors } from './maze.js';
import { makeRng, rngShuffle } from './random.js';

export function boonCount(run, id) { return run.boons.filter((b) => b === id).length; }
export function lanternRadius(run) { return 4.6 + boonCount(run, 'wick') * 1.1; }

export function createRun() {
  return {
    screen: 'title', // title | play | boon | win | lose | pause handled by flag
    paused: false, showMap: false, muted: false,
    levelIndex: 0, level: null,
    score: 0, coins: 0, gems: 0, totalTime: 0, keysStolen: 0,
    caught: 0, decoysUsed: 0, fools: 0, trapsSprung: 0, levelsCleared: 0,
    boons: [], shield: 0, decoys: 2,
    boonChoices: [], loseReason: '', grade: '', bestPlay: '',
    log: [], shake: 0, flash: 0, banner: '', bannerT: 0,
    particles: [], floaters: [], rng: makeRng(987654),
  };
}

export function addLog(run, text, colour = '#cfe3ee') {
  run.log.unshift({ text, colour, t: run.totalTime });
  if (run.log.length > 6) run.log.length = 6;
}
export function addFloater(run, x, y, text, colour = '#ffd94e') {
  run.floaters.push({ x, y, text, colour, life: 1.4 });
}
export function burst(run, x, y, colour, n = 14, speed = 2.4) {
  for (let i = 0; i < n; i++) {
    const a = run.rng() * Math.PI * 2, v = (0.3 + run.rng() * 0.7) * speed;
    run.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 0.5 + run.rng() * 0.7, colour, size: 2 + run.rng() * 3 });
  }
}

export function startLevel(run, levelIndex) {
  const spec = LEVELS[levelIndex];
  const { cols, rows } = spec;
  const grid = generateMaze(cols, rows, spec.seed);
  const rng = makeRng(spec.seed * 7 + 13);
  const open = (t) => t !== TILE.WALL;
  const start = [1, 1];
  const dist = bfsDistances(grid, cols, rows, start[0], start[1], open);
  const taken = new Set([start[1] * cols + start[0]]);
  const exit = farthestFloor(grid, cols, rows, dist, taken, 10);
  taken.add(exit[1] * cols + exit[0]);
  grid[exit[1] * cols + exit[0]] = TILE.EXIT;

  // Keys first, each in a far dead end, so coloured doors can never lock a key away.
  const keys = [];
  for (let i = 0; i < spec.keys; i++) {
    // Spread keys across the maze: far dead ends, but never clustered together,
    // so each key forces a different route past different wardens.
    let spot = null, bestScore = -1e9;
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
      const idx = y * cols + x;
      if (grid[idx] !== TILE.FLOOR || dist[idx] < 8 || taken.has(idx)) continue;
      let walls = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid[(y + dy) * cols + x + dx] === TILE.WALL) walls++;
      let score = dist[idx] * 2 + walls * 7;
      for (const other of [...keys.map((k) => [k.tx, k.ty]), exit]) {
        const d = Math.abs(x - other[0]) + Math.abs(y - other[1]);
        if (d < 9) score -= (9 - d) * 16;
      }
      if (score > bestScore) { bestScore = score; spot = [x, y]; }
    }
    if (!spot) break;
    taken.add(spot[1] * cols + spot[0]);
    keys.push({ x: spot[0] + 0.5, y: spot[1] + 0.5, tx: spot[0], ty: spot[1], colour: KEY_COLOURS[i % KEY_COLOURS.length], taken: false, bob: rng() * 6 });
  }

  // Coloured doors on corridor tiles: validated so every key stays reachable
  // with all doors shut, while the door still shortcuts or guards the deep route.
  const doors = [];
  if (spec.doors > 0) {
    const candidates = [];
    for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      if (grid[i] !== TILE.FLOOR || taken.has(i) || dist[i] < 7) continue;
      let neighbours = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid[(y + dy) * cols + x + dx] !== TILE.WALL) neighbours++;
      if (neighbours === 2) candidates.push([x, y]);
    }
    for (const [x, y] of rngShuffle(rng, candidates)) {
      if (doors.length >= spec.doors) break;
      if (doors.some((d) => Math.abs(d.tx - x) + Math.abs(d.ty - y) < 6)) continue;
      grid[y * cols + x] = TILE.DOOR;
      const shut = bfsDistances(grid, cols, rows, start[0], start[1], (t) => t === TILE.FLOOR || t === TILE.EXIT);
      const keysReachable = keys.every((k) => shut[k.ty * cols + k.tx] >= 0);
      if (!keysReachable) { grid[y * cols + x] = TILE.FLOOR; continue; }
      const colour = KEY_COLOURS[doors.length % KEY_COLOURS.length];
      doors.push({ tx: x, ty: y, colour, open: false, anim: 0 });
      taken.add(y * cols + x);
    }
  }

  const place = (count, minDist) => scatterFloors(grid, cols, rows, dist, taken, count, rng, minDist)
    .map(([x, y]) => ({ x: x + 0.5, y: y + 0.5, tx: x, ty: y, taken: false, bob: rng() * 6 }));
  const coins = place(spec.coins, 3);
  const gems = place(spec.gems, 9);
  const oils = place(spec.oil, 5);
  const hourglasses = place(spec.hourglasses, 8);
  const traps = scatterFloors(grid, cols, rows, dist, taken, spec.traps, rng, 6)
    .map(([x, y], i) => ({ tx: x, ty: y, kind: i % 2 ? 'current' : 'spikes', phase: rng() * 6, sprung: 0 }));

  const wardenSpots = scatterFloors(grid, cols, rows, dist, taken, spec.wardens.length, rng, Math.floor(cols * 0.45));
  const wardens = spec.wardens.map((w, i) => {
    const spot = wardenSpots[i] || exit;
    return {
      ...w, x: spot[0] + 0.5, y: spot[1] + 0.5, homeX: spot[0] + 0.5, homeY: spot[1] + 0.5,
      angle: rng() * Math.PI * 2, state: 'patrol', detect: 0, path: [], pathI: 0,
      target: null, lastSeen: null, memory: 0, bark: '', barkT: 0, repath: rng() * 0.4,
      walkPhase: rng() * 6, frozen: 0, stun: 0,
    };
  });

  run.levelIndex = levelIndex;
  run.level = {
    spec, grid, cols, rows, exit: { tx: exit[0], ty: exit[1], x: exit[0] + 0.5, y: exit[1] + 0.5 },
    keys, doors, coins, gems, oils, hourglasses, traps, wardens,
    player: { x: 1.5, y: 1.5, angle: 0, walkPhase: 0, moving: false, sprinting: false, invuln: 0 },
    explored: new Uint8Array(cols * rows),
    timeLeft: spec.time + boonCount(run, 'heart') * 35,
    timeTotal: spec.time + boonCount(run, 'heart') * 35,
    oil: 100, elapsed: 0, keysHeld: [], gateOpen: false, decoy: null,
    coinsGot: 0, gemsGot: 0, routeTiles: 0, lastTile: '1,1',
  };
  run.banner = spec.name;
  run.bannerT = 2.6;
  addLog(run, `${spec.name} — ${spec.objective}`, spec.palette.accent);
  revealAround(run);
  return run.level;
}

export function tileAt(level, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return TILE.WALL;
  return level.grid[ty * level.cols + tx];
}
export function isSolid(level, x, y) {
  const t = tileAt(level, x, y);
  if (t === TILE.WALL) return true;
  if (t === TILE.DOOR) {
    const door = level.doors.find((d) => d.tx === Math.floor(x) && d.ty === Math.floor(y));
    return !(door && door.open);
  }
  if (t === TILE.EXIT) return !level.gateOpen;
  return false;
}
export function revealAround(run) {
  const level = run.level;
  const r = lanternRadius(run) + 0.6;
  const px = level.player.x, py = level.player.y;
  for (let y = Math.max(0, Math.floor(py - r)); y <= Math.min(level.rows - 1, Math.floor(py + r)); y++) {
    for (let x = Math.max(0, Math.floor(px - r)); x <= Math.min(level.cols - 1, Math.floor(px + r)); x++) {
      if (Math.hypot(x + 0.5 - px, y + 0.5 - py) <= r) level.explored[y * level.cols + x] = 1;
    }
  }
}
export function exploredPercent(level) {
  let seen = 0, total = 0;
  for (let i = 0; i < level.grid.length; i++) {
    if (level.grid[i] === TILE.WALL) continue;
    total++;
    if (level.explored[i]) seen++;
  }
  return total ? Math.round((seen / total) * 100) : 0;
}
export function draftBoons(run) {
  const rng = makeRng(4242 + run.levelIndex * 131 + run.score);
  run.boonChoices = rngShuffle(rng, BOONS).slice(0, 3);
  return run.boonChoices;
}
export function applyBoon(run, boon) {
  run.boons.push(boon.id);
  if (boon.id === 'aegis') run.shield += 1;
  if (boon.id === 'decoys') run.decoys += 3;
  addLog(run, `Boon taken: ${boon.name}`, '#ffd94e');
}
