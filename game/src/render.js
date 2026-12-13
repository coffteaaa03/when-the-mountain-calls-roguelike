// render.js — draws the whole run on one screen: ASCII pass (all nine
// regions), quest + true clue, gear pack, telegraphed enemy intent with
// priced choices, and the message log. Legible shrunk, by design.

import { W, H, REGION_W, REGION_H, TERRAIN, GEAR, ENEMIES, QUESTS, REGION_NAMES, REGION_NOTES } from './data.js';
import { regionAt } from './world.js';
import { encounterChoices, hasGear, outcome } from './engine.js';

export const VIEW = { width: 1280, height: 800, mapX: 14, mapY: 64, cellW: 15, cellH: 19 };

const INK = '#e8e2d4', DIM = '#9a958a', GOLD = '#ffd97a', RED = '#ff7a5c';
const PANEL = '#161c26', EDGE = '#39445a';

function wrap(ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y); y += lineHeight; lines++;
      if (lines >= maxLines) return y;
      line = word;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

function box(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = '#2a3242'; ctx.fillRect(x, y, w, 10);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, w * frac), 10);
}

export function draw(ctx, s) {
  const { mapX, mapY, cellW, cellH } = VIEW;
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Header: title, seed, quest, phase — the run at a glance.
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 40);
  ctx.font = '16px ui-monospace, monospace';
  ctx.fillStyle = INK;
  const phase = s.phase === 'return' ? 'RETURN — the pass has changed'
    : s.phase === 'won' ? 'QUEST COMPLETE' : s.phase === 'dead' ? 'YOU DIED' : 'OUTBOUND';
  ctx.fillText(`seed ${s.seed}   quest: ${QUESTS[s.questType].title}   ${phase}   turn ${s.turn}`, 470, 38);

  box(ctx, 8, 56, 822, 586, '#10151f');
  const sight = s.night ? (hasGear(s, 'lantern') ? 9 : 4) : 99;
  const p = s.player;

  // Telegraphed danger tiles first, so glyphs sit on top of the warning.
  for (const e of s.world.enemies) {
    if (e.hp <= 0 || !e.intent) continue;
    ctx.fillStyle = 'rgba(255,60,40,0.38)';
    for (const t of e.intent.tiles) {
      ctx.fillRect(mapX + t.x * cellW, mapY + t.y * cellH - 15, cellW, cellH);
    }
  }

  ctx.font = 'bold 16px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const glyph = s.world.grid[y][x];
    const dim = Math.abs(x - p.x) + Math.abs(y - p.y) > sight;
    ctx.globalAlpha = dim ? 0.28 : 1;
    ctx.fillStyle = TERRAIN[glyph]?.color ?? INK;
    ctx.fillText(glyph, mapX + x * cellW + cellW / 2, mapY + y * cellH);
  }
  ctx.globalAlpha = 1;

  // Region frames + names: nine regions, numbered, always readable.
  ctx.font = 'bold 11px ui-monospace, monospace';
  for (let r = 0; r < 9; r++) {
    const rx = mapX + (r % 3) * REGION_W * cellW;
    const ry = mapY + Math.floor(r / 3) * REGION_H * cellH - 16;
    ctx.strokeStyle = r === regionAt(p.x, p.y) ? 'rgba(255,217,122,0.75)' : 'rgba(120,135,165,0.35)';
    ctx.lineWidth = r === regionAt(p.x, p.y) ? 2 : 1;
    ctx.strokeRect(rx, ry, REGION_W * cellW, REGION_H * cellH);
    const label = `${r + 1} ${REGION_NAMES[r].toUpperCase()}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(13,17,23,0.82)';
    ctx.fillRect(rx + 3, ry + 2, ctx.measureText(label).width + 8, 14);
    ctx.fillStyle = r === regionAt(p.x, p.y) ? GOLD : DIM;
    ctx.fillText(label, rx + 7, ry + 13);
  }

  // Gear on the ground, enemies, then the adventurer.
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px ui-monospace, monospace';
  for (const g of s.world.gearItems) {
    ctx.fillStyle = GEAR[g.id].color;
    ctx.fillText(GEAR[g.id].glyph, mapX + g.x * cellW + cellW / 2, mapY + g.y * cellH);
  }
  for (const e of s.world.enemies) {
    if (e.hp <= 0) continue;
    const ex = mapX + e.x * cellW + cellW / 2, ey = mapY + e.y * cellH;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(ex - 7, ey - 14, 14, 17);
    ctx.fillStyle = ENEMIES[e.kind].color;
    ctx.fillText(ENEMIES[e.kind].glyph, ex, ey);
    if (e.intent) {
      ctx.fillStyle = RED;
      ctx.font = 'bold 17px ui-monospace, monospace';
      ctx.fillText('!', ex + 9, ey - 8);
      ctx.font = 'bold 16px ui-monospace, monospace';
    }
    bar(ctx, ex - 7, ey + 2, 14, e.hp / e.maxHp, '#e05252');
  }
  const px = mapX + p.x * cellW + cellW / 2, py = mapY + p.y * cellH;
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(px, py - 5, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14100a';
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillText('@', px, py + 1);
  ctx.textAlign = 'left';

  drawPanel(ctx, s);
  drawLog(ctx, s);
  if (s.phase === 'dead' || s.phase === 'won') drawOutcome(ctx, s);
  if (s.help) drawHelp(ctx);
}

function drawPanel(ctx, s) {
  const x = 842, w = 424;
  box(ctx, x, 56, w, 586);
  let y = 88;
  const p = s.player;
  const region = regionAt(p.x, p.y);

  ctx.fillStyle = GOLD;
  ctx.font = 'bold 19px ui-monospace, monospace';
  ctx.fillText(`REGION ${region + 1}/9 — ${REGION_NAMES[region]}`, x + 16, y); y += 22;
  ctx.fillStyle = DIM;
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(REGION_NOTES[region], x + 16, y); y += 30;

  ctx.fillStyle = INK;
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText(`HP ${p.hp}/${p.maxHp}`, x + 16, y);
  bar(ctx, x + 110, y - 10, 170, p.hp / p.maxHp, p.hp > 8 ? '#5cb85c' : '#e05252');
  ctx.fillText(`STAM ${p.stamina}/6`, x + 296, y); y += 30;

  ctx.fillStyle = GOLD;
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText('QUEST', x + 16, y); y += 21;
  ctx.fillStyle = INK;
  ctx.font = '16px ui-monospace, monospace';
  y = wrap(ctx, s.phase === 'return'
    ? 'Done. Return to the trailhead (<) in region 1.'
    : `${QUESTS[s.questType].title}: ${QUESTS[s.questType].verb}.`, x + 16, y, w - 32, 20, 3);
  ctx.fillStyle = s.clueRead ? '#ffe9a8' : DIM;
  ctx.font = '15px ui-monospace, monospace';
  y = wrap(ctx, s.clueRead ? `Clue (true): ${s.world.clueText}`
    : 'Clue: unread — find the clue stone (?) in region 2, press E beside it.',
    x + 16, y + 2, w - 32, 19, 5);
  y += 8;

  ctx.fillStyle = GOLD;
  ctx.font = 'bold 16px ui-monospace, monospace';
  ctx.fillText(`PACK ${p.pack.length}/4 — gear gates the danger`, x + 16, y); y += 21;
  ctx.font = '15px ui-monospace, monospace';
  if (!p.pack.length) {
    ctx.fillStyle = DIM;
    ctx.fillText('(empty — gear lies in the pass: c r l p k f o)', x + 16, y); y += 20;
  }
  p.pack.forEach((item, i) => {
    ctx.fillStyle = GEAR[item.id].color;
    const charges = item.charges != null ? ` x${item.charges}` : '';
    ctx.fillText(`${i + 1} ${GEAR[item.id].glyph} ${GEAR[item.id].name}${charges}`, x + 16, y);
    ctx.fillStyle = DIM;
    ctx.fillText(GEAR[item.id].blurb, x + 30, y + 16);
    y += 33;
  });
  y += 4;

  const choices = encounterChoices(s);
  if (choices.length) {
    box(ctx, x + 10, y - 18, w - 20, 30 + choices.length * 21, '#2a1a16');
    ctx.fillStyle = RED;
    ctx.font = 'bold 16px ui-monospace, monospace';
    ctx.fillText('ENCOUNTER — choose, every option priced:', x + 20, y + 4);
    ctx.fillStyle = INK;
    ctx.font = '15px ui-monospace, monospace';
    choices.forEach((c, i) => ctx.fillText(c, x + 20, y + 28 + i * 21));
    y += 40 + choices.length * 21;
  }

  if (s.changes.length) {
    ctx.fillStyle = '#a8d8ea';
    ctx.font = 'bold 15px ui-monospace, monospace';
    ctx.fillText('THE PASS HAS CHANGED:', x + 16, y); y += 20;
    ctx.font = '14px ui-monospace, monospace';
    for (const c of s.changes) { ctx.fillText(`• ${c}`, x + 16, y); y += 18; }
    y += 4;
  }

  ctx.fillStyle = DIM;
  ctx.font = '14px ui-monospace, monospace';
  if (y < 552) {
    y = wrap(ctx, 'Move/bump: arrows WASD hjkl · B brace · F+dir shove · 1-4 use gear · E interact · . wait · R restart seed · N new seed · ? help',
      x + 16, Math.max(y, 566), w - 32, 18, 3);
  }
  ctx.fillStyle = '#6f7a8c';
  ctx.font = '12px ui-monospace, monospace';
  ctx.fillText('Art: original ASCII glyphs, drawn in code.', x + 16, 632);
}

function drawLog(ctx, s) {
  box(ctx, 8, 650, 1264, 140, '#10151f');
  ctx.font = '16px ui-monospace, monospace';
  const lines = s.log.slice(-6);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : DIM;
    if (line.startsWith('!')) ctx.fillStyle = RED;
    ctx.fillText(line.slice(0, 104), 22, 678 + i * 19);
  });
}

function drawOutcome(ctx, s) {
  const o = outcome(s);
  ctx.fillStyle = 'rgba(5,8,12,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  box(ctx, 340, 150, 600, 470, '#161c26');
  ctx.textAlign = 'center';
  ctx.fillStyle = s.phase === 'won' ? GOLD : RED;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(o.result, 640, 228);
  ctx.fillStyle = INK;
  ctx.font = '19px ui-monospace, monospace';
  const rows = [
    `seed ${o.seed} · ${o.quest}`,
    s.phase === 'dead' ? `killed by ${o.cause}` : 'quest done, home by lamplight',
    `turns ${o.turns} · regions seen ${o.regions} · foes down ${o.kills}`,
    `HP ${o.hp} · pack: ${o.gear}`,
    s.clueRead ? 'clue stone read: it told the truth' : 'clue stone never read',
    '',
    'Death ends the run. The seed does not forget.',
    'R — retry this seed    N — new seed, new quest',
  ];
  rows.forEach((row, i) => ctx.fillText(row, 640, 282 + i * 36));
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(5,8,12,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  box(ctx, 300, 110, 680, 560, '#161c26');
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText('How to cross the pass', 340, 162);
  ctx.fillStyle = INK;
  ctx.font = '17px ui-monospace, monospace';
  const lines = [
    'Nine regions, one quest per seed, one true clue.',
    'Finish the quest, then return to < in region 1.',
    'The pass changes behind you. Death ends the run.',
    '',
    'Arrows / WASD / hjkl — move, bump to attack',
    'B — brace: halve the next hit (1 stamina)',
    'F then direction — shove a foe (hazards hurt)',
    '1-4 — use pack gear (flask, ration)',
    'E — read clue stone, channel the curse totem',
    '. — wait (+3 stamina)    ? — this help',
    '',
    'Red tiles + ! = telegraphed heavy move next turn.',
    'I icefall needs crampons, : deep ford needs rope.',
    'Pack holds 4. Choose gear for the danger ahead.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 340, 204 + i * 30));
}
