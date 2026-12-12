// Emberwick main loop: smooth lantern-thief movement, key/door/gate rules,
// coin-gem-oil economy, traps, decoys, level flow and the graded endings.
import { VIEW_W, VIEW_H, SCORE, LEVELS } from './config.js';
import { createRun, startLevel, addLog, addFloater, burst, revealAround, draftBoons, applyBoon, boonCount } from './world.js';
import { updateWardens, alertWardens, throwDecoy, freezeWardens } from './enemies.js';
import { installInput, takePressed, moveVector, sprintHeld, mouse, keys } from './input.js';
import { drawGame, screenToTile, fmtTime } from './render.js';
import { drawTitle, drawBoonDraft, drawEnd, boonCardRects, gradeFor } from './screens.js';
import { ensureAudio, setMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { TILE } from './maze.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let run = createRun();
let snapshot = null;
let noiseT = 0;
let doorMsgT = 0;
let dripT = 2;
let titleT = 0;
const shotParam = new URLSearchParams(location.search).get('shot');
const frozen = shotParam !== null;

function resize() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  canvas.style.left = `${Math.floor((innerWidth - VIEW_W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((innerHeight - VIEW_H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', resize);
resize();
installInput(canvas, (event) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
    y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
  };
});

function takeSnapshot() {
  snapshot = { score: run.score, coins: run.coins, gems: run.gems, keysStolen: run.keysStolen, decoys: run.decoys, shield: run.shield };
}
function beginRun() {
  const muted = run.muted;
  run = createRun();
  run.muted = muted;
  startLevel(run, 0);
  takeSnapshot();
  run.screen = 'play';
  addLog(run, 'Descend. Steal the Brass Key, mind Warden Pell.', '#ffd94e');
}
function lose(reason) {
  run.screen = 'lose';
  run.loseReason = reason;
  run.grade = gradeFor(run);
  run.bestPlay = bestPlayLine();
  sfx.lose();
}
function bestPlayLine() {
  if (run.fools >= 5) return `fooled ${run.fools} wardens with firefly decoys and lived to brag`;
  if (run.gems >= 15) return `pocketed ${run.gems} gems from the flooded dark`;
  if (run.keysStolen >= 10) return `stole ${run.keysStolen} coloured keys under the wardens’ noses`;
  return `cleared ${run.levelsCleared} of 6 mazes with the lantern still lit`;
}
function clearLevel() {
  const level = run.level;
  const bonus = SCORE.level + Math.floor(level.timeLeft) * SCORE.secondLeft;
  run.score += bonus;
  run.levelsCleared++;
  burst(run, level.exit.x, level.exit.y, '#7dffb0', 36, 3.4);
  addLog(run, `${level.spec.name} cleared! +${bonus} (incl. ${fmtTime(level.timeLeft)} spare).`, '#7dffb0');
  if (run.levelIndex >= LEVELS.length - 1) {
    run.screen = 'win';
    run.grade = gradeFor(run);
    run.bestPlay = bestPlayLine();
    sfx.win();
  } else {
    draftBoons(run);
    run.screen = 'boon';
    sfx.boon();
  }
}
function onCatch(warden) {
  const level = run.level;
  run.caught++;
  run.flash = 1;
  run.shake = 0.7;
  if (run.shield > 0) {
    run.shield--;
    level.player.invuln = 2.6;
    warden.stun = 3;
    warden.state = 'suspicious';
    warden.detect = 0.4;
    burst(run, level.player.x, level.player.y, '#9fd8ff', 30, 3);
    addLog(run, `Aegis of Ash shatters — ${warden.name} grabs empty air!`, '#9fd8ff');
    sfx.alarm();
    return;
  }
  lose(`${warden.name} caught you in ${level.spec.name}, lantern and all.`);
}
function solidAt(level, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return true;
  const t = level.grid[ty * level.cols + tx];
  if (t === TILE.WALL) return true;
  if (t === TILE.DOOR) {
    const door = level.doors.find((d) => d.tx === tx && d.ty === ty);
    return !(door && door.open);
  }
  if (t === TILE.EXIT) return !level.gateOpen;
  return false;
}
function movePlayer(level, dt) {
  const p = level.player;
  const v = moveVector();
  p.moving = v.x !== 0 || v.y !== 0;
  p.sprinting = p.moving && sprintHeld();
  if (!p.moving) return;
  p.angle = Math.atan2(v.y, v.x);
  const boots = 1 + boonCount(run, 'boots') * 0.14;
  const oilDrag = level.oil <= 0 ? 0.78 : 1;
  const speed = (p.sprinting ? 5.6 : 3.7) * boots * oilDrag;
  const r = 0.31;
  const nx = p.x + v.x * speed * dt;
  if (!solidAt(level, nx + Math.sign(v.x) * r, p.y - r * 0.8) && !solidAt(level, nx + Math.sign(v.x) * r, p.y + r * 0.8)) p.x = nx;
  const ny = p.y + v.y * speed * dt;
  if (!solidAt(level, p.x - r * 0.8, ny + Math.sign(v.y) * r) && !solidAt(level, p.x + r * 0.8, ny + Math.sign(v.y) * r)) p.y = ny;
  p.walkPhase += dt * (p.sprinting ? 13 : 9.5);
  const tileKey = `${Math.floor(p.x)},${Math.floor(p.y)}`;
  if (tileKey !== level.lastTile) { level.lastTile = tileKey; level.routeTiles++; }
  if (p.sprinting) {
    noiseT -= dt;
    if (noiseT <= 0) {
      noiseT = 0.45;
      const radius = boonCount(run, 'slippers') > 0 ? 2.9 : 5.4;
      const heard = alertWardens(run, level, p.x, p.y, radius, 'noise');
      if (heard) addLog(run, `Sprint noise — ${heard} warden${heard > 1 ? 's' : ''} heard you!`, '#ffc44e');
    }
  }
}
function tryDoors(level, force) {
  const p = level.player;
  for (const door of level.doors) {
    if (door.open) { door.anim = Math.min(1, door.anim + 0.04); continue; }
    const d = Math.hypot(door.tx + 0.5 - p.x, door.ty + 0.5 - p.y);
    if (d > 1.25) continue;
    if (level.keysHeld.includes(door.colour.id)) {
      door.open = true;
      run.score += SCORE.door;
      burst(run, door.tx + 0.5, door.ty + 0.5, door.colour.colour, 20, 2.2);
      addLog(run, `${door.colour.name} turns — door open +${SCORE.door}.`, door.colour.colour);
      addFloater(run, door.tx + 0.5, door.ty, `+${SCORE.door}`, door.colour.colour);
      sfx.door();
    } else if ((force || d < 0.95) && doorMsgT <= 0) {
      doorMsgT = 1.6;
      addLog(run, `Locked. You need the ${door.colour.name} first.`, door.colour.colour);
    }
  }
}
function pickups(level) {
  const p = level.player;
  const pockets = boonCount(run, 'pockets') > 0 ? 2 : 1;
  const near = (item) => !item.taken && Math.hypot(item.x - p.x, item.y - p.y) < 0.58;
  for (const coin of level.coins) if (near(coin)) {
    coin.taken = true; level.coinsGot++; run.coins++;
    run.score += SCORE.coin * pockets;
    addFloater(run, coin.x, coin.y - 0.4, `+${SCORE.coin * pockets}`, '#f2c14e');
    burst(run, coin.x, coin.y, '#f2c14e', 7, 1.5);
    sfx.coin();
  }
  for (const gem of level.gems) if (near(gem)) {
    gem.taken = true; level.gemsGot++; run.gems++;
    run.score += SCORE.gem * pockets;
    addFloater(run, gem.x, gem.y - 0.4, `◆ +${SCORE.gem * pockets}`, '#5ee7ff');
    burst(run, gem.x, gem.y, '#5ee7ff', 16, 2.2);
    addLog(run, `Gem pocketed +${SCORE.gem * pockets} (${level.gemsGot}/${level.gems.length} here).`, '#5ee7ff');
    sfx.gem();
  }
  for (const oil of level.oils) if (near(oil)) {
    oil.taken = true;
    level.oil = clamp(level.oil + 38, 0, 100);
    addFloater(run, oil.x, oil.y - 0.4, 'oil +38%', '#ffb84e');
    addLog(run, `Lantern oil refilled to ${Math.round(level.oil)}%.`, '#ffb84e');
    sfx.key();
  }
  for (const hg of level.hourglasses) if (near(hg)) {
    hg.taken = true;
    freezeWardens(run, level, 5);
    addFloater(run, hg.x, hg.y - 0.4, '⏳ FROZEN 5s', '#9fd8ff');
    burst(run, hg.x, hg.y, '#9fd8ff', 24, 2.4);
    sfx.gate();
  }
  for (const key of level.keys) if (near(key)) {
    key.taken = true;
    level.keysHeld.push(key.colour.id);
    run.keysStolen++;
    run.score += SCORE.key;
    burst(run, key.x, key.y, key.colour.colour, 28, 2.8);
    addFloater(run, key.x, key.y - 0.5, `${key.colour.name} +${SCORE.key}`, key.colour.colour);
    const held = level.keys.filter((k) => k.taken).length;
    if (held >= level.keys.length) {
      level.gateOpen = true;
      addLog(run, 'All keys held — THE EXIT GATE IS OPEN! Run!', '#7dffb0');
      sfx.gate();
    } else {
      addLog(run, `${key.colour.name} stolen +${SCORE.key} (${held}/${level.keys.length} keys).`, key.colour.colour);
      sfx.key();
    }
    alertWardens(run, level, p.x, p.y, 4.2, 'noise');
  }
}
function traps(level, dt) {
  const p = level.player;
  for (const trap of level.traps) {
    trap.sprung = Math.max(0, trap.sprung - dt);
    if (Math.floor(p.x) !== trap.tx || Math.floor(p.y) !== trap.ty) continue;
    if (trap.kind === 'spikes') {
      const up = Math.sin(level.elapsed * 1.7 + trap.phase) > 0.25;
      if (up && trap.sprung <= 0 && p.invuln <= 0) {
        trap.sprung = 1.6;
        p.invuln = 0.9;
        run.trapsSprung++;
        level.timeLeft = Math.max(0, level.timeLeft - 6);
        run.shake = Math.max(run.shake, 0.45);
        run.flash = Math.max(run.flash, 0.6);
        burst(run, p.x, p.y, '#ff7a6b', 16, 2.4);
        addLog(run, 'Spike grate! −6 seconds, and the noise carries.', '#ff7a6b');
        alertWardens(run, level, p.x, p.y, 5, 'noise');
        sfx.trap();
      }
    } else {
      // Flood current shoves you downstream and eats your footing.
      p.x += Math.sin(level.elapsed * 2 + trap.phase) * dt * 0.9;
      p.y += dt * 1.15;
      if (trap.sprung <= 0) {
        trap.sprung = 2.5;
        addLog(run, 'Flood current — it drags you south. Fight it!', '#5ee7ff');
      }
    }
  }
}
function updatePlay(dt) {
  const level = run.level;
  level.elapsed += dt;
  run.totalTime += dt;
  level.timeLeft -= dt;
  const flask = boonCount(run, 'flask') > 0 ? 0.55 : 1;
  level.oil = Math.max(0, level.oil - dt * (100 / (level.spec.time * 0.92)) * flask);
  doorMsgT = Math.max(0, doorMsgT - dt);
  level.player.invuln = Math.max(0, level.player.invuln - dt);
  movePlayer(level, dt);
  tryDoors(level, keys.has('e'));
  pickups(level);
  traps(level, dt);
  updateWardens(run, level, dt, onCatch);
  if (run.screen !== 'play') return;
  revealAround(run);
  if (Math.floor(level.player.x) === level.exit.tx && Math.floor(level.player.y) === level.exit.ty && level.gateOpen) {
    clearLevel();
    return;
  }
  if (level.timeLeft <= 0) {
    lose(`The clock drowned you in ${level.spec.name} — time ran out.`);
    return;
  }
  if (level.oil <= 0 && !level.oilWarned) {
    level.oilWarned = true;
    addLog(run, 'Oil gone! Your lantern is a candle stub — find ⚱ oil.', '#ff7a6b');
  }
  dripT -= dt;
  if (dripT <= 0) { dripT = 1.5 + Math.random() * 3; sfx.drip(); }
  statusEl.textContent = `${level.spec.name}. ${level.spec.objective} Time ${fmtTime(level.timeLeft)}, score ${run.score}.`;
}
function updateFx(dt) {
  run.shake = Math.max(0, run.shake - dt * 1.8);
  run.flash = Math.max(0, run.flash - dt * 2.2);
  run.bannerT = Math.max(0, run.bannerT - dt);
  for (const p of run.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += dt * 1.6; p.life -= dt;
  }
  run.particles = run.particles.filter((p) => p.life > 0);
  for (const f of run.floaters) f.life -= dt;
  run.floaters = run.floaters.filter((f) => f.life > 0);
}
function handlePressed(pressed) {
  for (const key of pressed) {
    ensureAudio(run.muted);
    if (key === 'n') { run.muted = !run.muted; setMuted(run.muted); }
    if (run.screen === 'title' && (key === 'enter' || key === ' ')) beginRun();
    else if ((run.screen === 'win' || run.screen === 'lose') && key === 'enter') beginRun();
    else if (run.screen === 'boon' && ['1', '2', '3'].includes(key)) {
      applyBoon(run, run.boonChoices[Number(key) - 1]);
      sfx.boon();
      startLevel(run, run.levelIndex + 1);
      takeSnapshot();
      run.screen = 'play';
    } else if (run.screen === 'play') {
      if (key === 'p') run.paused = !run.paused;
      if (key === 'm') run.showMap = !run.showMap;
      if (key === 'escape') { run.showMap = false; run.paused = false; }
      if (key === 'r') {
        Object.assign(run, { score: snapshot.score, coins: snapshot.coins, gems: snapshot.gems, keysStolen: snapshot.keysStolen, decoys: snapshot.decoys, shield: snapshot.shield });
        startLevel(run, run.levelIndex);
        run.paused = false; run.showMap = false;
        addLog(run, 'Level restarted. The wardens reset their routes.', '#ffc44e');
      }
    }
  }
}
function handleClick() {
  if (!mouse.clicked) return;
  mouse.clicked = false;
  ensureAudio(run.muted);
  if (run.screen === 'title') { beginRun(); return; }
  if (run.screen === 'boon') {
    const rects = boonCardRects();
    const i = rects.findIndex((r) => mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h);
    if (i >= 0) {
      applyBoon(run, run.boonChoices[i]);
      sfx.boon();
      startLevel(run, run.levelIndex + 1);
      takeSnapshot();
      run.screen = 'play';
    }
    return;
  }
  if (run.screen === 'play' && !run.paused && !run.showMap) {
    const level = run.level;
    const { tx, ty } = screenToTile(level, mouse.x, mouse.y);
    if (tx < 0 || ty < 0 || tx >= level.cols || ty >= level.rows) return;
    if (level.grid[ty * level.cols + tx] === TILE.WALL) { addLog(run, 'Decoys need open water, not wall.', '#ffc44e'); return; }
    if (Math.hypot(tx - level.player.x, ty - level.player.y) > 9.5) { addLog(run, 'Too far to throw — 9 tiles at most.', '#ffc44e'); return; }
    if (throwDecoy(run, level, tx, ty)) sfx.decoy();
  }
}

// Boot: title over a lit first maze, or a frozen staged screenshot.
startLevel(run, 0);
takeSnapshot();
run.screen = 'title';
run.bannerT = 0;
if (frozen) stageShot(run, Number(shotParam) || 1);
window.__stage = (n) => stageShot(run, n);
window.__run = () => run;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  titleT += dt;
  if (!frozen) {
    handlePressed(takePressed());
    handleClick();
    if (run.screen === 'play' && !run.paused && !run.showMap) updatePlay(dt);
    else if (run.level) run.level.elapsed += dt * 0.35;
    updateFx(dt);
  }
  drawGame(ctx, run);
  if (run.screen === 'title') drawTitle(ctx, run, titleT);
  else if (run.screen === 'boon') drawBoonDraft(ctx, run, mouse);
  else if (run.screen === 'win' || run.screen === 'lose') drawEnd(ctx, run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
