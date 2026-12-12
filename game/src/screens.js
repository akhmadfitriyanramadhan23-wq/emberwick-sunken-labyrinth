// Full screens: the title pitch, the between-level boon draft (pick 1 of 3),
// and the graded win / lose endings with best-play statistics.
import { VIEW_W, VIEW_H, LEVELS, BOONS } from './config.js';
import { fmtTime } from './render.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(ctx, str, x, y, size, colour, align = 'center', weight = '700') {
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, accent = '#f2c14e') {
  ctx.fillStyle = 'rgba(7,14,22,0.94)';
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 18); ctx.stroke();
}

export function drawTitle(ctx, run, t) {
  ctx.fillStyle = 'rgba(4,8,13,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 190, 62, 900, 596);
  text(ctx, '🪔', 640, 128, 54, '#ffd94e');
  text(ctx, 'EMBERWICK', 640, 190, 72, '#ffd94e', 'center', '900');
  text(ctx, 'T H E   S U N K E N   L A B Y R I N T H', 640, 238, 24, '#9fd8ff', 'center', '900');
  text(ctx, 'Six flooded mazes. One lantern. Every warden wants both.', 640, 276, 20, '#eaf4fa', 'center', 'italic 700');
  const rows = [
    ['6', 'named levels, 21×15 → 33×21, each a new palette'],
    ['17', 'named wardens with vision cones, barks and grudges'],
    ['3', 'coloured keys + doors, gate locked until you hold them all'],
    ['9', 'boons to draft between levels — build your thief'],
    ['⏱', 'timed, scored, counted: coins, gems, oil, map %'],
  ];
  rows.forEach(([num, label], i) => {
    const y = 322 + i * 36;
    text(ctx, num, 430, y, 24, '#ffd94e', 'right', '900');
    text(ctx, label, 452, y, 19, '#cfe3ee', 'left', '700');
  });
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '▶  PRESS ENTER OR CLICK TO DESCEND', 640, 532, 27, '#7dffb0', 'center', '900');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD move · SHIFT sprint (loud) · E open door · CLICK throw firefly decoy · M map · P pause',
    640, 574, 16.5, '#9fc4d8', 'center', '700');
  text(ctx, 'Steal the keys. Mind the cones. Reach the green EXIT before oil and time run out.',
    640, 604, 16.5, '#9fc4d8', 'center', 'italic 700');
}

export function boonCardRects() {
  return [0, 1, 2].map((i) => ({ x: 150 + i * 340, y: 250, w: 300, h: 300 }));
}
export function drawBoonDraft(ctx, run, mouse) {
  ctx.fillStyle = 'rgba(4,8,13,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, `✓ ${LEVELS[run.levelIndex].name} CLEARED`, 640, 92, 36, '#7dffb0', 'center', '900');
  text(ctx, `Score ${run.score.toLocaleString('en-US')} · run time ${fmtTime(run.totalTime)} · next: ${LEVELS[run.levelIndex + 1].name}`,
    640, 134, 20, '#eaf4fa', 'center', '700');
  text(ctx, 'CHOOSE 1 BOON OF 3 — press 1 / 2 / 3 or click', 640, 186, 24, '#ffd94e', 'center', '900');
  const rects = boonCardRects();
  run.boonChoices.forEach((boon, i) => {
    const r = rects[i];
    const hover = mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
    panel(ctx, r.x, r.y, r.w, r.h, hover ? '#7dffb0' : '#f2c14e');
    text(ctx, `${i + 1}`, r.x + r.w / 2, r.y + 34, 22, '#7fa3b5', 'center', '900');
    text(ctx, boon.icon, r.x + r.w / 2, r.y + 96, 62, '#ffd94e');
    text(ctx, boon.name, r.x + r.w / 2, r.y + 158, 27, '#eaf4fa', 'center', '900');
    ctx.font = "600 17px Georgia, serif";
    ctx.fillStyle = '#a9c6d4';
    ctx.textAlign = 'center';
    const words = boon.text.split(' ');
    let line = '', y = r.y + 196;
    for (const word of words) {
      if (ctx.measureText(line + word).width > r.w - 44) { ctx.fillText(line, r.x + r.w / 2, y); y += 24; line = ''; }
      line += word + ' ';
    }
    if (line) ctx.fillText(line, r.x + r.w / 2, y);
    const owned = run.boons.filter((b) => b === boon.id).length;
    if (owned) text(ctx, `already owned ×${owned} — stacks`, r.x + r.w / 2, r.y + r.h - 30, 15, '#ffc44e', 'center', '700');
  });
  text(ctx, `Boons so far: ${run.boons.length ? [...new Set(run.boons)].join(' · ') : 'none yet'}`, 640, 606, 17, '#9fc4d8', 'center', '700');
}

export function gradeFor(run) {
  if (run.screen !== 'win') return run.levelsCleared >= 4 ? 'C' : 'D';
  if (run.score >= 15000 && run.caught === 0) return 'S';
  if (run.score >= 11000) return 'A';
  if (run.score >= 7500) return 'B';
  return 'C';
}
export function drawEnd(ctx, run) {
  const won = run.screen === 'win';
  ctx.fillStyle = won ? 'rgba(6,20,14,0.78)' : 'rgba(20,6,6,0.8)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 66, 700, 588, won ? '#7dffb0' : '#ff7a6b');
  text(ctx, won ? '♛' : '🪔', 640, 132, 56, won ? '#ffd94e' : '#ff7a6b');
  text(ctx, won ? 'THE THRONE GATE OPENS' : 'THE LANTERN GOES OUT', 640, 196, 42, won ? '#7dffb0' : '#ff7a6b', 'center', '900');
  text(ctx, won
    ? 'You walk out of the Sunken Labyrinth with every key still warm.'
    : run.loseReason, 640, 240, 19, '#eaf4fa', 'center', 'italic 700');
  // Grade medallion
  ctx.fillStyle = run.grade === 'S' ? '#ffd94e' : '#1a2632';
  ctx.beginPath(); ctx.arc(640, 322, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd94e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 322, 46, 0, Math.PI * 2); ctx.stroke();
  text(ctx, run.grade, 640, 324, 52, run.grade === 'S' ? '#101820' : '#ffd94e', 'center', '900');
  text(ctx, 'GRADE', 640, 384, 14, '#7fa3b5', 'center', '900');
  const stats = [
    ['Final score', run.score.toLocaleString('en-US')],
    ['Levels cleared', `${run.levelsCleared} / 6`],
    ['Run time', fmtTime(run.totalTime)],
    ['Keys stolen', `${run.keysStolen}`],
    ['Coins + gems', `${run.coins} ◉ · ${run.gems} ◆`],
    ['Wardens fooled by decoys', `${run.fools}`],
    ['Times caught', `${run.caught}`],
    ['Traps sprung', `${run.trapsSprung}`],
    ['Boons drafted', `${run.boons.length}`],
  ];
  stats.forEach(([label, value], i) => {
    const col = i % 3, row = (i / 3) | 0;
    const cx = 430 + col * 210, cy = 424 + row * 54;
    text(ctx, label, cx, cy, 13.5, '#7fa3b5', 'center', '900');
    text(ctx, value, cx, cy + 24, 23, '#eaf4fa', 'center', '900');
  });
  if (run.bestPlay) text(ctx, `Best play: ${run.bestPlay}`, 640, 586, 16.5, '#ffd94e', 'center', 'italic 700');
  text(ctx, '▶  PRESS ENTER TO RUN IT AGAIN', 640, 618, 23, '#7dffb0', 'center', '900');
}
export { BOONS };
