// Warden brains: patrol routes, vision cones with a filling detection eye,
// suspicious investigation of noise and decoys, and full chase pathfinding.
import { BARKS, SCORE } from './config.js';
import { TILE, bfsPath, hasLineOfSight } from './maze.js';
import { addLog, addFloater, burst, boonCount } from './world.js';
import { clamp } from './random.js';

function bark(run, warden, kind) {
  const lines = BARKS[kind];
  warden.bark = lines[Math.floor(run.rng() * lines.length)];
  warden.barkT = 2.2;
}
function passableFor(level) {
  return (t, x, y) => {
    if (t === TILE.WALL) return false;
    if (t === TILE.DOOR) {
      const door = level.doors.find((d) => d.tx === x && d.ty === y);
      return !!(door && door.open);
    }
    if (t === TILE.EXIT) return level.gateOpen;
    return true;
  };
}
function setPath(level, warden, tx, ty) {
  const path = bfsPath(level.grid, level.cols, level.rows,
    Math.floor(warden.x), Math.floor(warden.y), tx, ty, passableFor(level));
  if (path) { warden.path = path; warden.pathI = 0; }
  return !!path;
}
function randomPatrolTarget(run, level, warden) {
  for (let tries = 0; tries < 24; tries++) {
    const x = 1 + Math.floor(run.rng() * (level.cols - 2));
    const y = 1 + Math.floor(run.rng() * (level.rows - 2));
    if (level.grid[y * level.cols + x] !== TILE.FLOOR) continue;
    if (Math.hypot(x - warden.x, y - warden.y) < 5) continue;
    if (setPath(level, warden, x, y)) return;
  }
}

export function wardenSeesPlayer(run, level, warden) {
  const p = level.player;
  const dx = p.x - warden.x, dy = p.y - warden.y;
  const distance = Math.hypot(dx, dy);
  const lanternBonus = level.oil > 4 ? 0.7 : 0; // a bright lantern is easier to spot
  const range = warden.vision + lanternBonus;
  if (distance > range) return 0;
  let angleDiff = Math.atan2(dy, dx) - warden.angle;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
  const cone = warden.kind === 'hound' ? 0.85 : 0.62;
  if (Math.abs(angleDiff) > cone && distance > 1.15) return 0;
  if (!hasLineOfSight(level.grid, level.cols, level.rows, warden.x, warden.y, p.x, p.y)) return 0;
  return clamp(1.25 - distance / range, 0.15, 1.2);
}

export function alertWardens(run, level, x, y, radius, reason) {
  let heard = 0;
  for (const warden of level.wardens) {
    if (warden.state === 'chase' || warden.frozen > 0) continue;
    const hearing = warden.kind === 'hound' ? radius * 1.7 : radius;
    if (Math.hypot(warden.x - x, warden.y - y) > hearing) continue;
    warden.state = 'suspicious';
    warden.lastSeen = [Math.floor(x), Math.floor(y)];
    warden.memory = 4;
    warden.detect = Math.max(warden.detect, 0.45);
    setPath(level, warden, Math.floor(x), Math.floor(y));
    bark(run, warden, reason === 'decoy' ? 'decoy' : 'suspicious');
    heard++;
  }
  return heard;
}

export function updateWardens(run, level, dt, onCatch) {
  const p = level.player;
  for (const warden of level.wardens) {
    warden.barkT = Math.max(0, warden.barkT - dt);
    if (warden.frozen > 0) { warden.frozen -= dt; continue; }
    if (warden.stun > 0) { warden.stun -= dt; continue; }

    const seen = p.invuln > 0 ? 0 : wardenSeesPlayer(run, level, warden);
    if (seen > 0) {
      warden.detect = clamp(warden.detect + dt * (0.55 + seen * 1.15), 0, 1);
      warden.lastSeen = [Math.floor(p.x), Math.floor(p.y)];
      warden.memory = 5;
      if (warden.detect >= 1 && warden.state !== 'chase') {
        warden.state = 'chase';
        bark(run, warden, 'chase');
        addLog(run, `${warden.name} has you in sight!`, '#ff7a6b');
        run.shake = Math.max(run.shake, 0.25);
      } else if (warden.detect > 0.35 && warden.state === 'patrol') {
        warden.state = 'suspicious';
        bark(run, warden, 'suspicious');
      }
    } else {
      warden.detect = clamp(warden.detect - dt * (warden.state === 'chase' ? 0.07 : 0.22), 0, 1);
      warden.memory -= dt;
      if (warden.state === 'chase' && warden.memory <= 0) {
        warden.state = 'suspicious';
        warden.detect = 0.55;
        bark(run, warden, 'lost');
        addLog(run, `You broke ${warden.name}’s line of sight.`, '#9fe8c0');
      } else if (warden.state === 'suspicious' && warden.memory <= 0 && warden.detect <= 0.05) {
        warden.state = 'patrol';
        warden.path = [];
      }
    }

    // The Lantern-Eater sips oil whenever it can see your flame.
    if (warden.kind === 'eater' && seen > 0) level.oil = Math.max(0, level.oil - dt * 3.2);

    warden.repath -= dt;
    if (warden.state === 'chase' && warden.repath <= 0) {
      setPath(level, warden, Math.floor(p.x), Math.floor(p.y));
      warden.repath = 0.35;
    } else if (warden.state === 'suspicious' && warden.lastSeen && warden.pathI >= warden.path.length && warden.repath <= 0) {
      setPath(level, warden, warden.lastSeen[0], warden.lastSeen[1]);
      warden.repath = 0.8;
    } else if (warden.state === 'patrol' && warden.pathI >= warden.path.length) {
      randomPatrolTarget(run, level, warden);
      if (run.rng() < 0.25) bark(run, warden, 'patrol');
    }

    const speedMul = warden.state === 'chase' ? 1.28 : warden.state === 'suspicious' ? 1.08 : 0.72;
    const step = warden.speed * speedMul * dt;
    if (warden.pathI < warden.path.length) {
      const [tx, ty] = warden.path[warden.pathI];
      const gx = tx + 0.5, gy = ty + 0.5;
      const dx = gx - warden.x, dy = gy - warden.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.08) warden.pathI++;
      else {
        warden.x += (dx / d) * Math.min(step, d);
        warden.y += (dy / d) * Math.min(step, d);
        warden.angle = Math.atan2(dy, dx);
        warden.walkPhase += dt * 9;
      }
    } else if (warden.state === 'suspicious') {
      warden.angle += Math.sin(level.elapsed * 2.2 + warden.walkPhase) * dt * 1.6; // scanning
    }

    if (Math.hypot(warden.x - p.x, warden.y - p.y) < 0.52 && p.invuln <= 0) onCatch(warden);
  }

  // A thrown firefly decoy pulls every curious warden off your route.
  if (level.decoy) {
    level.decoy.life -= dt;
    if (level.decoy.life <= 0) level.decoy = null;
  }
}

export function throwDecoy(run, level, tx, ty) {
  if (run.decoys <= 0) { addLog(run, 'No firefly decoys left.', '#ff7a6b'); return false; }
  run.decoys--;
  run.decoysUsed++;
  level.decoy = { x: tx + 0.5, y: ty + 0.5, life: 6 };
  burst(run, tx + 0.5, ty + 0.5, '#b7ff7a', 22, 1.8);
  const heard = alertWardens(run, level, tx + 0.5, ty + 0.5, 9, 'decoy');
  if (heard > 0) {
    run.fools += heard;
    run.score += SCORE.decoyFool * heard;
    addFloater(run, tx + 0.5, ty, `fooled ×${heard} +${SCORE.decoyFool * heard}`, '#b7ff7a');
  }
  addLog(run, `Fireflies thrown — ${heard} warden${heard === 1 ? '' : 's'} investigating.`, '#b7ff7a');
  return true;
}
export function freezeWardens(run, level, seconds) {
  for (const warden of level.wardens) warden.frozen = Math.max(warden.frozen, seconds);
  addLog(run, `Hourglass! Every warden frozen for ${seconds}s.`, '#9fd8ff');
}
export { boonCount };
