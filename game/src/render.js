// Canvas rendering: textured flooded walls, lantern fog-of-war, vision cones,
// named wardens with barks, a dense side HUD and a minimap that fills as you go.
import { VIEW_W, VIEW_H, MAZE_X, MAZE_Y, MAZE_W, MAZE_H, HUD_X, HUD_W, LEVELS } from './config.js';
import { TILE } from './maze.js';
import { exploredPercent, lanternRadius, boonCount } from './world.js';
import { hash2, clamp } from './random.js';

export function tileSize(level) {
  return Math.min(MAZE_W / level.cols, MAZE_H / level.rows);
}
export function mazeOrigin(level) {
  const t = tileSize(level);
  return { x: MAZE_X + (MAZE_W - t * level.cols) / 2, y: MAZE_Y + (MAZE_H - t * level.rows) / 2, t };
}
export function screenToTile(level, sx, sy) {
  const o = mazeOrigin(level);
  return { tx: Math.floor((sx - o.x) / o.t), ty: Math.floor((sy - o.y) / o.t) };
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, colour, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function bar(ctx, x, y, w, h, frac, colour, bg = '#1a2632') {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  if (frac > 0.01) { rr(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); ctx.fillStyle = colour; ctx.fill(); }
}
export function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}


function drawKeyIcon(ctx, x, y, size, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, size * 0.16);
  ctx.beginPath(); ctx.arc(x - size * 0.22, y - size * 0.18, size * 0.26, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - size * 0.05, y);
  ctx.lineTo(x + size * 0.38, y + size * 0.38);
  ctx.moveTo(x + size * 0.18, y + size * 0.18);
  ctx.lineTo(x + size * 0.34, y + size * 0.08);
  ctx.moveTo(x + size * 0.3, y + size * 0.3);
  ctx.lineTo(x + size * 0.46, y + size * 0.2);
  ctx.stroke();
}
function drawTile(ctx, run, level, x, y, o) {
  const pal = level.spec.palette;
  const t = level.grid[y * level.cols + x];
  const px = o.x + x * o.t, py = o.y + y * o.t;
  const explored = level.explored[y * level.cols + x];
  const p = level.player;
  const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
  const lit = clamp(1.15 - d / (lanternRadius(run) + 1.2), 0, 1);
  const h = hash2(x, y, level.spec.seed);
  if (t === TILE.WALL) {
    ctx.fillStyle = explored ? pal.wall : '#22384a';
    ctx.fillRect(px, py, o.t + 0.5, o.t + 0.5);
    if (explored) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(px, py, o.t + 0.5, o.t + 0.5);
      ctx.fillStyle = pal.wallTop;
      ctx.fillRect(px, py, o.t + 0.5, Math.max(2, o.t * 0.22));
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      if (h > 0.55) ctx.fillRect(px + o.t * (0.15 + h * 0.5), py + o.t * 0.45, o.t * 0.3, 2);
      if (h < 0.22) { ctx.fillStyle = pal.water; ctx.fillRect(px + 2, py + o.t - 4, o.t - 4, 3); }
    }
  } else {
    ctx.fillStyle = explored ? ((x + y) % 2 ? pal.floor : pal.floorAlt) : '#101e2a';
    ctx.fillRect(px, py, o.t + 0.5, o.t + 0.5);
    if (explored && h > 0.72) { // puddles catching the lantern
      ctx.fillStyle = pal.water;
      ctx.beginPath();
      ctx.ellipse(px + o.t * (0.3 + h * 0.4), py + o.t * 0.62, o.t * 0.3, o.t * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (explored && h < 0.1) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(px + o.t * 0.4, py + o.t * 0.4, 3, 3); }
  }
  if (!explored) { ctx.fillStyle = 'rgba(2,5,9,0.52)'; ctx.fillRect(px, py, o.t + 0.5, o.t + 0.5); }
  else if (lit < 0.98) { ctx.fillStyle = `rgba(3,7,12,${(1 - lit) * 0.34})`; ctx.fillRect(px, py, o.t + 0.5, o.t + 0.5); }
}

function drawExitGate(ctx, run, level, o) {
  const { exit } = level;
  const px = o.x + exit.tx * o.t, py = o.y + exit.ty * o.t;
  const pulse = 0.65 + Math.sin(level.elapsed * 3.2) * 0.35;
  const glow = ctx.createRadialGradient(px + o.t / 2, py + o.t / 2, 2, px + o.t / 2, py + o.t / 2, o.t * 2.1);
  glow.addColorStop(0, level.gateOpen ? `rgba(120,255,170,${0.55 * pulse})` : `rgba(255,190,70,${0.4 * pulse})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - o.t * 1.6, py - o.t * 1.6, o.t * 4.2, o.t * 4.2);
  ctx.fillStyle = level.gateOpen ? '#1d5e3a' : '#5e4314';
  rr(ctx, px + 1, py + 1, o.t - 2, o.t - 2, 4); ctx.fill();
  ctx.strokeStyle = level.gateOpen ? '#7dffb0' : '#ffd94e';
  ctx.lineWidth = 2.5;
  rr(ctx, px + 1.5, py + 1.5, o.t - 3, o.t - 3, 4); ctx.stroke();
  if (!level.gateOpen) {
    ctx.strokeStyle = '#ffd94e'; ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(px + (o.t * i) / 4, py + 3); ctx.lineTo(px + (o.t * i) / 4, py + o.t - 3); ctx.stroke(); }
    text(ctx, '🔒', px + o.t / 2, py + o.t / 2, Math.max(11, o.t * 0.52), '#fff', 'center');
    text(ctx, 'EXIT', px + o.t / 2, py - 9, 13, '#ffd94e', 'center', '900');
  } else {
    text(ctx, 'EXIT ➜', px + o.t / 2, py - 9, 13, '#7dffb0', 'center', '900');
    text(ctx, '⬆', px + o.t / 2, py + o.t / 2, Math.max(13, o.t * 0.6), '#d8ffe4', 'center', '900');
  }
}

function drawDoor(ctx, level, door, o) {
  const px = o.x + door.tx * o.t, py = o.y + door.ty * o.t;
  const openFrac = door.open ? Math.min(1, door.anim) : 0;
  ctx.fillStyle = door.colour.dark;
  ctx.fillRect(px, py, o.t, o.t);
  ctx.fillStyle = door.colour.colour;
  const slide = openFrac * o.t * 0.82;
  ctx.fillRect(px + 2, py + 2, o.t - 4 - slide, o.t - 4);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 1; i <= 2; i++) ctx.fillRect(px + (o.t * i) / 3, py + 3, 2, o.t - 6);
  if (!door.open) drawKeyIcon(ctx, px + o.t / 2, py + o.t / 2, o.t * 0.62, '#101820');
}

function drawPickups(ctx, run, level, o) {
  const bob = (item) => Math.sin(level.elapsed * 3 + item.bob) * 2;
  for (const coin of level.coins) {
    if (coin.taken || !level.explored[coin.ty * level.cols + coin.tx]) continue;
    const px = o.x + coin.x * o.t, py = o.y + coin.y * o.t + bob(coin);
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(px, py, o.t * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(px - 1.5, py - 1.5, o.t * 0.09, 0, Math.PI * 2); ctx.fill();
  }
  for (const gem of level.gems) {
    if (gem.taken || !level.explored[gem.ty * level.cols + gem.tx]) continue;
    const px = o.x + gem.x * o.t, py = o.y + gem.y * o.t + bob(gem);
    ctx.fillStyle = '#5ee7ff';
    ctx.beginPath();
    ctx.moveTo(px, py - o.t * 0.3); ctx.lineTo(px + o.t * 0.22, py); ctx.lineTo(px, py + o.t * 0.3); ctx.lineTo(px - o.t * 0.22, py);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(px - 2, py - 3, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const oil of level.oils) {
    if (oil.taken || !level.explored[oil.ty * level.cols + oil.tx]) continue;
    const px = o.x + oil.x * o.t, py = o.y + oil.y * o.t + bob(oil);
    text(ctx, '⚱', px, py, Math.max(14, o.t * 0.66), '#ffb84e', 'center');
  }
  for (const hg of level.hourglasses) {
    if (hg.taken || !level.explored[hg.ty * level.cols + hg.tx]) continue;
    const px = o.x + hg.x * o.t, py = o.y + hg.y * o.t + bob(hg);
    text(ctx, '⏳', px, py, Math.max(14, o.t * 0.66), '#9fd8ff', 'center');
  }
  for (const trap of level.traps) {
    if (!level.explored[trap.ty * level.cols + trap.tx]) continue;
    const px = o.x + trap.tx * o.t, py = o.y + trap.ty * o.t;
    if (trap.kind === 'spikes') {
      const up = 0.35 + 0.65 * Math.max(0, Math.sin(level.elapsed * 1.7 + trap.phase));
      ctx.fillStyle = '#c8d4de';
      for (let i = 0; i < 3; i++) {
        const sx = px + o.t * (0.22 + i * 0.28);
        ctx.beginPath();
        ctx.moveTo(sx - o.t * 0.11, py + o.t * 0.85);
        ctx.lineTo(sx, py + o.t * (0.85 - 0.55 * up));
        ctx.lineTo(sx + o.t * 0.11, py + o.t * 0.85);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,90,70,0.5)';
      ctx.fillRect(px + 2, py + o.t - 4, o.t - 4, 2.5);
    } else {
      ctx.strokeStyle = 'rgba(94,231,255,0.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const yy = py + o.t * (0.35 + i * 0.32) + Math.sin(level.elapsed * 4 + trap.phase + i) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 3, yy);
        ctx.quadraticCurveTo(px + o.t / 2, yy - 5, px + o.t - 3, yy);
        ctx.stroke();
      }
    }
  }
  for (const key of level.keys) {
    if (key.taken) continue;
    const seen = level.explored[key.ty * level.cols + key.tx];
    const px = o.x + key.x * o.t, py = o.y + key.y * o.t + bob(key);
    if (seen) {
      const glow = ctx.createRadialGradient(px, py, 1, px, py, o.t * 1.5);
      glow.addColorStop(0, key.colour.colour + 'aa');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(px - o.t * 1.5, py - o.t * 1.5, o.t * 3, o.t * 3);
      drawKeyIcon(ctx, px, py, o.t * 0.95, key.colour.colour);
    }
  }
  if (level.decoy) {
    const px = o.x + level.decoy.x * o.t, py = o.y + level.decoy.y * o.t;
    for (let i = 0; i < 9; i++) {
      const a = level.elapsed * 3 + i * 0.9;
      ctx.fillStyle = i % 2 ? '#b7ff7a' : '#eaffb0';
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * o.t * 0.45, py + Math.sin(a * 1.3) * o.t * 0.35, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, 'DECOY', px, py - o.t * 0.75, 11, '#b7ff7a', 'center', '900');
  }
}

function drawVisionCone(ctx, level, warden, o) {
  const px = o.x + warden.x * o.t, py = o.y + warden.y * o.t;
  const range = warden.vision * o.t;
  const cone = warden.kind === 'hound' ? 0.85 : 0.62;
  const colour = warden.state === 'chase' ? '255,80,60' : warden.state === 'suspicious' ? '255,190,70' : '255,235,170';
  const grad = ctx.createRadialGradient(px, py, 4, px, py, range);
  grad.addColorStop(0, `rgba(${colour},${warden.state === 'patrol' ? 0.20 : 0.34})`);
  grad.addColorStop(1, `rgba(${colour},0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.arc(px, py, range, warden.angle - cone, warden.angle + cone);
  ctx.closePath();
  ctx.fill();
}

function drawFigure(ctx, x, y, t, angle, walkPhase, moving, colours, lantern) {
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * t * 0.08 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(x, y + t * 0.34, t * 0.3, t * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  ctx.fillStyle = colours.cloak;
  ctx.beginPath();
  ctx.moveTo(x - t * 0.3, y + t * 0.36);
  ctx.quadraticCurveTo(x - t * 0.34, y - t * 0.18 - bob, x, y - t * 0.3 - bob);
  ctx.quadraticCurveTo(x + t * 0.34, y - t * 0.18 - bob, x + t * 0.3, y + t * 0.36);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = colours.trim;
  ctx.fillRect(x - t * 0.3, y + t * 0.28, t * 0.6, t * 0.08);
  // head + hood
  ctx.fillStyle = colours.skin;
  ctx.beginPath(); ctx.arc(x, y - t * 0.34 - bob, t * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = colours.cloak;
  ctx.lineWidth = t * 0.13;
  ctx.beginPath(); ctx.arc(x, y - t * 0.36 - bob, t * 0.22, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  // facing eyes
  const ex = Math.cos(angle) * t * 0.1, ey = Math.sin(angle) * t * 0.06;
  ctx.fillStyle = '#101820';
  ctx.beginPath(); ctx.arc(x + ex - t * 0.07, y - t * 0.34 - bob + ey, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + ex + t * 0.07, y - t * 0.34 - bob + ey, 1.8, 0, Math.PI * 2); ctx.fill();
  if (lantern) {
    const lx = x + Math.cos(angle) * t * 0.42, ly = y + Math.sin(angle) * t * 0.3 + t * 0.08;
    ctx.strokeStyle = '#8a6414'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lx, ly - t * 0.14); ctx.stroke();
    ctx.fillStyle = '#3a2a10';
    rr(ctx, lx - t * 0.13, ly - t * 0.16, t * 0.26, t * 0.34, 3); ctx.fill();
    ctx.fillStyle = '#ffd94e';
    ctx.beginPath(); ctx.arc(lx, ly + t * 0.01, t * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(lx, ly, t * 0.05, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWardens(ctx, run, level, o) {
  const palettes = {
    warden: { cloak: '#5e2430', trim: '#f2c14e', skin: '#e8c39a' },
    hound: { cloak: '#3a3f4a', trim: '#9fd8ff', skin: '#d8b48a' },
    eater: { cloak: '#241432', trim: '#b7a6ff', skin: '#cbb8e8' },
    captain: { cloak: '#123a2a', trim: '#ffd94e', skin: '#e8c39a' },
  };
  for (const warden of level.wardens) {
    const near = Math.hypot(warden.x - level.player.x, warden.y - level.player.y) < lanternRadius(run) + 2.5;
    if (near || level.explored[Math.floor(warden.y) * level.cols + Math.floor(warden.x)]) drawVisionCone(ctx, level, warden, o);
  }
  for (const warden of level.wardens) {
    const px = o.x + warden.x * o.t, py = o.y + warden.y * o.t;
    const near = Math.hypot(warden.x - level.player.x, warden.y - level.player.y) < lanternRadius(run) + 2.5;
    if (!near && !level.explored[Math.floor(warden.y) * level.cols + Math.floor(warden.x)]) continue;
    if (warden.frozen > 0) {
      ctx.fillStyle = 'rgba(159,216,255,0.35)';
      rr(ctx, px - o.t * 0.42, py - o.t * 0.62, o.t * 0.84, o.t * 1.1, 8); ctx.fill();
    }
    drawFigure(ctx, px, py, o.t * (warden.kind === 'captain' ? 1.18 : 1), warden.angle, warden.walkPhase,
      warden.pathI < warden.path.length, palettes[warden.kind], warden.kind !== 'hound');
    if (warden.kind === 'hound') text(ctx, '🐾', px, py - o.t * 0.62, 13, '#9fd8ff', 'center');
    if (warden.kind === 'captain') text(ctx, '♛', px, py - o.t * 0.78, 17, '#ffd94e', 'center', '900');
    // detection eye
    if (warden.detect > 0.03 || warden.state !== 'patrol') {
      const label = warden.state === 'chase' ? '!' : warden.state === 'suspicious' ? '?' : '·';
      const colour = warden.state === 'chase' ? '#ff5a3c' : '#ffc44e';
      ctx.fillStyle = 'rgba(5,10,16,0.85)';
      rr(ctx, px - 13, py - o.t * 0.95 - 12, 26, 17, 6); ctx.fill();
      text(ctx, label, px, py - o.t * 0.95 - 3, 15, colour, 'center', '900');
      bar(ctx, px - 16, py - o.t * 0.95 + 8, 32, 4, warden.detect, colour, '#2a3644');
    }
    if (warden.barkT > 0 && warden.bark) {
      ctx.font = "italic 700 13px Georgia, serif";
      const w = ctx.measureText(warden.bark).width + 16;
      const bx = clamp(px - w / 2, 8, HUD_X - w - 8), by = py - o.t * 1.35 - 22;
      ctx.fillStyle = 'rgba(246,238,220,0.96)';
      rr(ctx, bx, by, w, 22, 8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px - 5, by + 22); ctx.lineTo(px + 5, by + 22); ctx.lineTo(px, by + 30); ctx.closePath(); ctx.fill();
      text(ctx, warden.bark, bx + w / 2, by + 11, 13, '#24303c', 'center', 'italic 700');
    }
  }
}

function drawPlayer(ctx, run, level, o) {
  const p = level.player;
  const px = o.x + p.x * o.t, py = o.y + p.y * o.t;
  const flicker = 0.92 + Math.sin(level.elapsed * 11) * 0.04 + Math.sin(level.elapsed * 23) * 0.04;
  const radius = lanternRadius(run) * o.t * flicker * (level.oil > 4 ? 1 : 0.45);
  const glow = ctx.createRadialGradient(px, py, 4, px, py, radius);
  glow.addColorStop(0, 'rgba(255,214,110,0.42)');
  glow.addColorStop(0.55, 'rgba(255,170,70,0.16)');
  glow.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  if (p.invuln > 0 && Math.floor(level.elapsed * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  drawFigure(ctx, px, py, o.t * 1.05, p.angle, p.walkPhase, p.moving,
    { cloak: '#175e63', trim: '#ffd94e', skin: '#f0c8a0' }, true);
  ctx.globalAlpha = 1;
  if (run.shield > 0) {
    ctx.strokeStyle = 'rgba(159,216,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, o.t * 0.52, 0, Math.PI * 2); ctx.stroke();
  }
  if (p.sprinting) {
    ctx.strokeStyle = 'rgba(255,220,150,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const bx = px - Math.cos(p.angle) * o.t * (0.5 + i * 0.22);
      const by = py - Math.sin(p.angle) * o.t * (0.5 + i * 0.22) + (i - 1) * 6;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - Math.cos(p.angle) * 12, by - Math.sin(p.angle) * 12); ctx.stroke();
    }
  }
  // Thief's Compass arrow
  if (boonCount(run, 'compass') > 0) {
    const target = level.keys.find((k) => !k.taken) || level.exit;
    const a = Math.atan2(target.y - p.y, target.x - p.x);
    const ax = px + Math.cos(a) * o.t * 0.95, ay = py + Math.sin(a) * o.t * 0.95;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(a);
    ctx.fillStyle = '#ffd94e';
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawMinimap(ctx, run, level, x, y, w, h, big = false) {
  const cw = w / level.cols, ch = h / level.rows;
  ctx.fillStyle = '#0a141e';
  rr(ctx, x - 4, y - 4, w + 8, h + 8, 8); ctx.fill();
  ctx.strokeStyle = '#33506a'; ctx.lineWidth = 1.5;
  rr(ctx, x - 4, y - 4, w + 8, h + 8, 8); ctx.stroke();
  for (let ty = 0; ty < level.rows; ty++) for (let tx = 0; tx < level.cols; tx++) {
    const t = level.grid[ty * level.cols + tx];
    const seen = level.explored[ty * level.cols + tx];
    ctx.fillStyle = t === TILE.WALL ? (seen ? '#4a7d99' : '#1d303f') : (seen ? '#1b2e3a' : '#0e1a24');
    ctx.fillRect(x + tx * cw, y + ty * ch, cw + 0.5, ch + 0.5);
  }
  for (const door of level.doors) {
    if (!level.explored[door.ty * level.cols + door.tx]) continue;
    ctx.fillStyle = door.open ? '#3f8a68' : door.colour.colour;
    ctx.fillRect(x + door.tx * cw - 1, y + door.ty * ch - 1, cw + 2, ch + 2);
  }
  for (const key of level.keys) {
    if (key.taken || !level.explored[key.ty * level.cols + key.tx]) continue;
    ctx.fillStyle = key.colour.colour;
    ctx.beginPath(); ctx.arc(x + key.x * cw, y + key.y * ch, big ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
  }
  if (level.explored[level.exit.ty * level.cols + level.exit.tx] || level.gateOpen) {
    ctx.fillStyle = level.gateOpen ? '#7dffb0' : '#ffd94e';
    const ex = x + level.exit.x * cw, ey = y + level.exit.y * ch;
    ctx.beginPath(); ctx.arc(ex, ey, big ? 7 : 4.6, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'EXIT', ex, ey - (big ? 13 : 10), big ? 13 : 9, '#7dffb0', 'center', '900');
  }
  for (const warden of level.wardens) {
    if (Math.hypot(warden.x - level.player.x, warden.y - level.player.y) > lanternRadius(run) + 2) continue;
    ctx.fillStyle = warden.state === 'chase' ? '#ff5a3c' : warden.state === 'suspicious' ? '#ffc44e' : '#e88ca0';
    ctx.beginPath(); ctx.arc(x + warden.x * cw, y + warden.y * ch, big ? 4.6 : 3.2, 0, Math.PI * 2); ctx.fill();
  }
  const px = x + level.player.x * cw, py = y + level.player.y * ch;
  ctx.fillStyle = '#ffd94e';
  ctx.beginPath(); ctx.arc(px, py, big ? 6 : 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px, py, (big ? 9 : 6.5) + Math.sin(level.elapsed * 4) * 1.4, 0, Math.PI * 2); ctx.stroke();
}

function drawHud(ctx, run, level) {
  const x = HUD_X, w = HUD_W;
  const pal = level.spec.palette;
  ctx.fillStyle = '#0c1620';
  ctx.fillRect(x, 0, w, VIEW_H);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(x, 0, 3, VIEW_H);
  let y = 26;
  text(ctx, 'EMBERWICK', x + 18, y, 25, '#ffd94e', 'left', '900');
  text(ctx, `LEVEL ${run.levelIndex + 1} / 6`, x + w - 16, y, 14, '#9fc4d8', 'right', '900');
  y += 26;
  text(ctx, level.spec.name, x + 18, y, 16.5, '#eaf4fa', 'left', '900');
  y += 22;
  ctx.font = "italic 600 13.5px Georgia, serif";
  ctx.fillStyle = '#a9c6d4';
  ctx.textAlign = 'left';
  const words = level.spec.objective.split(' ');
  let line = '';
  for (const word of words) {
    if (ctx.measureText(line + word).width > w - 36) { ctx.fillText(line, x + 18, y); y += 17; line = ''; }
    line += word + ' ';
  }
  if (line) { ctx.fillText(line, x + 18, y); y += 8; }

  // Clock + oil meters: the run is timed and counted, out loud.
  y += 16;
  const urgent = level.timeLeft < 30;
  text(ctx, '⏱ TIME', x + 18, y, 13, '#9fc4d8', 'left', '900');
  text(ctx, fmtTime(level.timeLeft), x + w - 16, y, 24, urgent ? '#ff7a6b' : '#eaf4fa', 'right', '900');
  y += 16;
  bar(ctx, x + 18, y, w - 36, 9, level.timeLeft / level.timeTotal, urgent ? '#ff5a3c' : '#2fd4c4');
  y += 24;
  text(ctx, '🪔 LANTERN OIL', x + 18, y, 13, '#9fc4d8', 'left', '900');
  text(ctx, `${Math.round(level.oil)}%`, x + w - 16, y, 17, level.oil < 22 ? '#ff7a6b' : '#ffd94e', 'right', '900');
  y += 15;
  bar(ctx, x + 18, y, w - 36, 9, level.oil / 100, level.oil < 22 ? '#ff5a3c' : '#ffb84e');
  y += 26;

  // Score economy row
  const cells = [
    ['SCORE', run.score.toLocaleString('en-US'), '#ffd94e'],
    ['◉ COINS', `${level.coinsGot}/${level.coins.length}`, '#f2c14e'],
    ['◆ GEMS', `${level.gemsGot}/${level.gems.length}`, '#5ee7ff'],
  ];
  cells.forEach(([label, value, colour], i) => {
    const cx = x + 18 + i * ((w - 36) / 3);
    text(ctx, label, cx, y, 11.5, '#7fa3b5', 'left', '900');
    text(ctx, value, cx, y + 19, 19, colour, 'left', '900');
  });
  y += 44;

  // Keys + gate state
  text(ctx, 'KEYS', x + 18, y, 12, '#7fa3b5', 'left', '900');
  level.keys.forEach((key, i) => {
    const kx = x + 74 + i * 34;
    ctx.fillStyle = key.taken ? key.colour.colour : 'rgba(255,255,255,0.10)';
    rr(ctx, kx - 13, y - 12, 26, 24, 6); ctx.fill();
    drawKeyIcon(ctx, kx, y + 1, 19, key.taken ? '#101820' : key.colour.colour);
  });
  text(ctx, level.gateOpen ? 'GATE OPEN ➜ EXIT!' : `gate locked · ${level.keys.filter((k) => k.taken).length}/${level.keys.length}`,
    x + w - 16, y, 13.5, level.gateOpen ? '#7dffb0' : '#ffc44e', 'right', '900');
  y += 24;
  text(ctx, `✿ decoys ${run.decoys} (click)   ⛨ shield ${run.shield}   map ${exploredPercent(level)}%`,
    x + 18, y, 13.5, '#cfe3ee', 'left', '700');
  y += 18;

  // Minimap that fills as you explore
  text(ctx, 'MAP — fills as you explore (M)', x + 18, y, 11.5, '#7fa3b5', 'left', '900');
  y += 10;
  const mapW = w - 44;
  const mapH = mapW * (level.rows / level.cols);
  drawMinimap(ctx, run, level, x + 22, y + 4, mapW, mapH);
  y += mapH + 22;

  // Warden roster with live states
  text(ctx, 'WARDENS', x + 18, y, 12, '#7fa3b5', 'left', '900');
  y += 17;
  for (const warden of level.wardens) {
    const stateColour = warden.frozen > 0 ? '#9fd8ff' : warden.state === 'chase' ? '#ff5a3c' : warden.state === 'suspicious' ? '#ffc44e' : '#7fa3b5';
    const stateLabel = warden.frozen > 0 ? `FROZEN ${Math.ceil(warden.frozen)}s` : warden.state.toUpperCase();
    ctx.fillStyle = stateColour;
    ctx.beginPath(); ctx.arc(x + 24, y, 4.5, 0, Math.PI * 2); ctx.fill();
    text(ctx, warden.name, x + 36, y, 14.5, '#eaf4fa', 'left', '700');
    text(ctx, stateLabel, x + w - 16, y, 12.5, stateColour, 'right', '900');
    y += 19;
  }
  y += 2;

  // Boons owned
  if (run.boons.length) {
    text(ctx, 'BOONS', x + 18, y, 12, '#7fa3b5', 'left', '900');
    const names = [...new Set(run.boons)].map((id) => {
      const n = boonCount(run, id);
      return n > 1 ? `${id}×${n}` : id;
    }).join(' · ');
    text(ctx, names, x + 76, y, 12.5, '#ffd94e', 'left', '700');
    y += 19;
  }

  // Event log
  text(ctx, 'LOG', x + 18, y, 12, '#7fa3b5', 'left', '900');
  y += 16;
  for (const entry of run.log.slice(0, 3).reverse()) {
    ctx.font = "600 12.5px Georgia, serif";
    ctx.fillStyle = entry.colour;
    ctx.textAlign = 'left';
    let str = entry.text;
    while (ctx.measureText(str).width > w - 36 && str.length > 8) str = str.slice(0, -2);
    if (str !== entry.text) str += '…';
    ctx.fillText(str, x + 18, y);
    y += 16;
  }

  // Controls legend pinned to the bottom
  const ly = VIEW_H - 58;
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  rr(ctx, x + 12, ly - 14, w - 24, 62, 8); ctx.fill();
  text(ctx, 'WASD / ←↑↓→ move · SHIFT sprint (loud!)', x + 20, ly, 13, '#cfe3ee', 'left', '700');
  text(ctx, 'E open door · CLICK throw decoy · M map', x + 20, ly + 18, 13, '#cfe3ee', 'left', '700');
  text(ctx, 'P pause · R restart level · N mute', x + 20, ly + 36, 13, '#cfe3ee', 'left', '700');
}

export function drawGame(ctx, run) {
  const level = run.level;
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Header strip over the maze
  text(ctx, '🪔 EMBERWICK: THE SUNKEN LABYRINTH', 18, 26, 21, '#ffd94e', 'left', '900');
  text(ctx, `run ${fmtTime(run.totalTime)} · score ${run.score.toLocaleString('en-US')} · level ${run.levelIndex + 1} of 6`,
    HUD_X - 18, 26, 15, '#9fc4d8', 'right', '700');
  const chasing = level.wardens.filter((w) => w.state === 'chase').length;
  if (chasing) text(ctx, `⚠ ${chasing} WARDEN${chasing > 1 ? 'S' : ''} CHASING YOU`, MAZE_X + MAZE_W / 2, 48, 15, '#ff7a6b', 'center', '900');
  else if (level.gateOpen) text(ctx, '✓ GATE OPEN — REACH THE GREEN EXIT', MAZE_X + MAZE_W / 2, 48, 15, '#7dffb0', 'center', '900');
  else text(ctx, level.spec.objective, MAZE_X + MAZE_W / 2, 48, 14.5, '#a9c6d4', 'center', 'italic 700');

  const o = mazeOrigin(level);
  ctx.save();
  if (run.shake > 0) ctx.translate((Math.random() - 0.5) * run.shake * 14, (Math.random() - 0.5) * run.shake * 14);
  ctx.fillStyle = '#0a141e';
  rr(ctx, o.x - 6, o.y - 6, o.t * level.cols + 12, o.t * level.rows + 12, 10); ctx.fill();
  ctx.strokeStyle = level.spec.palette.wallTop;
  ctx.lineWidth = 2;
  rr(ctx, o.x - 6, o.y - 6, o.t * level.cols + 12, o.t * level.rows + 12, 10); ctx.stroke();
  for (let y = 0; y < level.rows; y++) for (let x = 0; x < level.cols; x++) drawTile(ctx, run, level, x, y, o);
  for (const door of level.doors) if (level.explored[door.ty * level.cols + door.tx]) drawDoor(ctx, level, door, o);
  drawExitGate(ctx, run, level, o);
  drawPickups(ctx, run, level, o);
  drawWardens(ctx, run, level, o);
  drawPlayer(ctx, run, level, o);
  // particles + floaters
  for (const p of run.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(o.x + p.x * o.t, o.y + p.y * o.t, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of run.floaters) {
    text(ctx, f.text, o.x + f.x * o.t, o.y + f.y * o.t - (1.4 - f.life) * 26, 16, f.colour, 'center', '900');
  }
  // fireflies drifting in the lantern light
  for (let i = 0; i < 26; i++) {
    const fx = level.player.x + Math.sin(level.elapsed * 0.7 + i * 2.4) * (2 + (i % 5));
    const fy = level.player.y + Math.cos(level.elapsed * 0.55 + i * 1.7) * (1.6 + (i % 4));
    ctx.fillStyle = `rgba(183,255,122,${0.25 + 0.35 * Math.abs(Math.sin(level.elapsed * 2 + i))})`;
    ctx.beginPath(); ctx.arc(o.x + fx * o.t, o.y + fy * o.t, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  drawHud(ctx, run, level);

  if (run.bannerT > 0 && run.screen === 'play') {
    ctx.globalAlpha = clamp(run.bannerT / 0.6, 0, 1);
    ctx.fillStyle = 'rgba(5,10,16,0.72)';
    rr(ctx, MAZE_X + MAZE_W / 2 - 320, 300, 640, 92, 14); ctx.fill();
    ctx.strokeStyle = level.spec.palette.accent; ctx.lineWidth = 2;
    rr(ctx, MAZE_X + MAZE_W / 2 - 320, 300, 640, 92, 14); ctx.stroke();
    text(ctx, run.banner, MAZE_X + MAZE_W / 2, 332, 34, '#ffd94e', 'center', '900');
    text(ctx, level.spec.objective, MAZE_X + MAZE_W / 2, 366, 17, '#eaf4fa', 'center', 'italic 700');
    ctx.globalAlpha = 1;
  }
  if (run.showMap && run.screen === 'play') {
    ctx.fillStyle = 'rgba(4,8,13,0.88)';
    ctx.fillRect(0, 0, HUD_X, VIEW_H);
    text(ctx, `MAP — ${exploredPercent(level)}% explored`, HUD_X / 2, 44, 26, '#ffd94e', 'center', '900');
    const w = 780, h = w * (level.rows / level.cols);
    drawMinimap(ctx, run, level, (HUD_X - w) / 2, (VIEW_H - h) / 2 + 24, w, h, true);
    text(ctx, 'M or ESC to close · gold = you · green = exit · red = chasing warden', HUD_X / 2, VIEW_H - 36, 15, '#9fc4d8', 'center', '700');
  }
  if (run.paused && run.screen === 'play') {
    ctx.fillStyle = 'rgba(4,8,13,0.7)';
    ctx.fillRect(0, 0, HUD_X, VIEW_H);
    text(ctx, '⏸ PAUSED', HUD_X / 2, 320, 44, '#ffd94e', 'center', '900');
    text(ctx, 'P to resume · R restart level', HUD_X / 2, 366, 18, '#eaf4fa', 'center', '700');
  }
  if (run.flash > 0) {
    ctx.fillStyle = `rgba(255,70,50,${run.flash * 0.35})`;
    ctx.fillRect(0, 0, HUD_X, VIEW_H);
  }
}
export { LEVELS };
