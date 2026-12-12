// Deterministic screenshot staging: ?shot=1..4 arranges a real mid-action state
// (chase, fog exploration, boon draft, graded win) so the cover shows the game
// at its most complete. Everything staged is ordinary game state, rendered by
// the same code a player sees.
import { BOONS } from './config.js';
import { TILE, bfsDistances } from './maze.js';
import { startLevel, addLog, burst } from './world.js';
import { gradeFor } from './screens.js';

function revealByDistance(level, maxDist) {
  const dist = bfsDistances(level.grid, level.cols, level.rows, 1, 1, (t) => t !== TILE.WALL);
  for (let i = 0; i < level.grid.length; i++) {
    if (dist[i] >= 0 && dist[i] <= maxDist) level.explored[i] = 1;
  }
  return dist;
}
function tileAtDistance(level, dist, want) {
  let best = [1, 1], bestDiff = 1e9;
  for (let y = 1; y < level.rows - 1; y++) for (let x = 1; x < level.cols - 1; x++) {
    const d = dist[y * level.cols + x];
    if (d < 0 || level.grid[y * level.cols + x] !== TILE.FLOOR) continue;
    if (Math.abs(d - want) < bestDiff) { bestDiff = Math.abs(d - want); best = [x, y]; }
  }
  return best;
}
function floorNear(level, cx, cy, minD, maxD) {
  let best = null, bestScore = 1e9;
  for (let y = 1; y < level.rows - 1; y++) for (let x = 1; x < level.cols - 1; x++) {
    if (level.grid[y * level.cols + x] !== TILE.FLOOR) continue;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d < minD || d > maxD) continue;
    if (Math.abs(d - (minD + maxD) / 2) < bestScore) { bestScore = Math.abs(d - (minD + maxD) / 2); best = [x + 0.5, y + 0.5]; }
  }
  return best || [cx + 3, cy];
}

export function stageShot(run, n) {
  run.bannerT = 0;
  if (n === 1) {
    // COVER: level III mid-chase — one key stolen, Lantern-Eater hunting,
    // Moth suspicious, coins half-gathered, clock and oil both draining.
    run.boons = ['wick', 'compass'];
    run.shield = 1;
    run.decoys = 3;
    const level = startLevel(run, 2);
    const dist = revealByDistance(level, 72);
    const spot = tileAtDistance(level, dist, 34);
    level.player.x = spot[0] + 0.5;
    level.player.y = spot[1] + 0.5;
    level.player.angle = -0.5;
    level.player.moving = true;
    level.player.sprinting = true;
    level.player.walkPhase = 2.2;
    level.keys[0].taken = true;
    level.keysHeld = [level.keys[0].colour.id];
    level.coins.slice(0, 11).forEach((c) => { c.taken = true; });
    level.coinsGot = 11;
    level.gems[0].taken = true;
    level.gemsGot = 1;
    level.timeLeft = 118;
    level.oil = 58;
    level.elapsed = 87;
    run.score = 4850;
    run.coins = 29;
    run.gems = 4;
    run.keysStolen = 4;
    run.totalTime = 391;
    const eater = level.wardens[0];
    const ep = floorNear(level, level.player.x, level.player.y, 2.6, 4.2);
    eater.x = ep[0]; eater.y = ep[1];
    eater.angle = Math.atan2(level.player.y - eater.y, level.player.x - eater.x);
    eater.state = 'chase'; eater.detect = 1;
    eater.bark = 'THIEF! The lantern — there!';
    eater.barkT = 3;
    const moth = level.wardens[2];
    const mp = floorNear(level, level.player.x, level.player.y, 4.5, 6.5);
    moth.x = mp[0]; moth.y = mp[1];
    moth.angle = Math.atan2(level.player.y - moth.y, level.player.x - moth.x) + 0.4;
    moth.state = 'suspicious'; moth.detect = 0.62;
    moth.bark = 'I heard that.';
    moth.barkT = 3;
    level.wardens[1].state = 'patrol';
    level.wardens[1].detect = 0.12;
    burst(run, level.player.x, level.player.y, '#ffd94e', 16, 2);
    run.log = [];
    addLog(run, 'The Lantern-Eater has you in sight!', '#ff7a6b');
    addLog(run, 'Brass Key stolen +300 — 1 of 2 keys held.', '#f2c14e');
    addLog(run, 'Gem pocketed +150. Oil at 58%.', '#5ee7ff');
    run.screen = 'play';
  } else if (n === 2) {
    // Level I exploration: fog still thick, map just starting to fill.
    run.boons = [];
    const level = startLevel(run, 0);
    const dist = revealByDistance(level, 30);
    const spot = tileAtDistance(level, dist, 12);
    level.player.x = spot[0] + 0.5;
    level.player.y = spot[1] + 0.5;
    level.player.angle = 0.35;
    level.player.moving = true;
    level.player.walkPhase = 1.4;
    level.coins.slice(0, 4).forEach((c) => { c.taken = true; });
    level.coinsGot = 4;
    level.timeLeft = 129;
    level.oil = 86;
    level.elapsed = 21;
    run.score = 100;
    run.totalTime = 21;
    const pell = level.wardens[0];
    const pp = floorNear(level, level.player.x, level.player.y, 4.2, 6);
    pell.x = pp[0]; pell.y = pp[1];
    pell.angle = Math.atan2(level.player.y - pell.y, level.player.x - pell.x) + 1.15;
    pell.state = 'patrol'; pell.detect = 0.18;
    pell.bark = 'Drip. Drip. Drip.';
    pell.barkT = 3;
    run.log = [];
    addLog(run, 'I. The Drowned Vestibule — steal the Brass Key.', '#f2c14e');
    addLog(run, 'Coin +25. The map fills as you explore.', '#cfe3ee');
    run.screen = 'play';
  } else if (n === 3) {
    // Boon draft between levels II and III, over the cleared maze.
    run.boons = ['boots'];
    const level = startLevel(run, 1);
    revealByDistance(level, 60);
    level.keys.forEach((k) => { k.taken = true; });
    level.gateOpen = true;
    level.coinsGot = 15;
    level.gemsGot = 2;
    level.timeLeft = 64;
    level.oil = 47;
    level.elapsed = 116;
    run.score = 3925;
    run.totalTime = 274;
    run.levelsCleared = 2;
    run.boonChoices = [BOONS[0], BOONS[3], BOONS[8]];
    run.screen = 'boon';
  } else {
    // Graded win over the Sunken Throne.
    run.boons = ['wick', 'compass', 'aegis', 'boots', 'pockets'];
    const level = startLevel(run, 5);
    revealByDistance(level, 90);
    level.keys.forEach((k) => { k.taken = true; });
    level.gateOpen = true;
    level.coinsGot = 27;
    level.gemsGot = 6;
    level.timeLeft = 71;
    level.oil = 34;
    level.elapsed = 214;
    run.score = 16240;
    run.coins = 118;
    run.gems = 21;
    run.keysStolen = 14;
    run.fools = 7;
    run.caught = 0;
    run.trapsSprung = 3;
    run.levelsCleared = 6;
    run.totalTime = 1086;
    run.bestPlay = 'fooled Captain Mire and Sister Vex with one firefly throw in the Sunken Throne';
    run.screen = 'win';
    run.grade = gradeFor(run);
  }
  run.bannerT = 0;
  return run;
}
