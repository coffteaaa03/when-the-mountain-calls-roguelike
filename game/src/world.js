// world.js — builds the seeded pass: nine connected regions in a 3x3,
// a snake trail through all of them, gated shortcuts, one quest, one
// true clue, and gear placed before the danger it answers.

import { makeRng, hashSeed } from './rng.js';
import { W, H, REGION_W, REGION_H, REGION_NAMES, REGION_NOTES, QUEST_ORDER, ENEMIES } from './data.js';

export const regionAt = (x, y) =>
  Math.min(2, Math.floor(y / REGION_H)) * 3 + Math.min(2, Math.floor(x / REGION_W));
export const regionName = (i) => `${i + 1}. ${REGION_NAMES[i]}`;
export const centerOf = (i) => ({
  x: (i % 3) * REGION_W + Math.floor(REGION_W / 2),
  y: Math.floor(i / 3) * REGION_H + Math.floor(REGION_H / 2),
});

// The snake trail visits every region; extra links make detours possible
// when a gate (or a golem) makes the short way a bad idea.
const LINKS = [
  [0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 6], [6, 7], [7, 8], // snake
  [1, 4], [4, 7], [2, 1], [5, 8],                                  // detours
];

function scatter(grid, rng, region, glyph, count) {
  const x0 = (region % 3) * REGION_W, y0 = Math.floor(region / 3) * REGION_H;
  for (let n = 0; n < count; n++) {
    const x = x0 + rng.int(1, REGION_W - 2);
    const y = y0 + rng.int(1, REGION_H - 2);
    if (grid[y][x] === '.' || grid[y][x] === ',') grid[y][x] = glyph;
  }
}

function carveTrail(grid, a, b, glyph = '.') {
  let { x, y } = a;
  const step = (nx, ny) => {
    x = nx; y = ny;
    for (const [dx, dy] of [[0, 0], [0, 1], [1, 0]]) {
      const cx = x + dx, cy = y + dy;
      if (cx > 0 && cy > 0 && cx < W - 1 && cy < H - 1) grid[cy][cx] = glyph;
    }
  };
  while (x !== b.x) step(x + Math.sign(b.x - x), y);
  while (y !== b.y) step(x, y + Math.sign(b.y - y));
}

function findSpot(grid, rng, region, taken) {
  const x0 = (region % 3) * REGION_W, y0 = Math.floor(region / 3) * REGION_H;
  for (let tries = 0; tries < 200; tries++) {
    const x = x0 + rng.int(2, REGION_W - 3);
    const y = y0 + rng.int(2, REGION_H - 3);
    const key = `${x},${y}`;
    if ((grid[y][x] === '.' || grid[y][x] === ',') && !taken.has(key)) {
      taken.add(key);
      return { x, y };
    }
  }
  const c = centerOf(region);
  return { x: c.x + 2, y: c.y };
}

export function generateWorld(seed) {
  const rng = makeRng(`mountain:${seed}`);
  const questType = QUEST_ORDER[hashSeed(`quest:${seed}`) % 3];
  const grid = Array.from({ length: H }, () => Array(W).fill('.'));

  // Base ground: scree grows commoner the higher (later) the region.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = regionAt(x, y);
    grid[y][x] = rng.chance(0.12 + r * 0.035) ? ',' : '.';
  }
  // Region dressing, each region with its own texture.
  scatter(grid, rng, 0, 'T', 26); scatter(grid, rng, 0, '#', 6);
  scatter(grid, rng, 1, 'T', 12); scatter(grid, rng, 1, '~', 30);
  scatter(grid, rng, 2, '#', 20); scatter(grid, rng, 2, ',', 40);
  scatter(grid, rng, 3, 'T', 34); scatter(grid, rng, 3, '#', 8);
  scatter(grid, rng, 4, '#', 30); scatter(grid, rng, 4, 'T', 6);
  scatter(grid, rng, 5, '*', 44); scatter(grid, rng, 5, '#', 12);
  scatter(grid, rng, 6, '^', 16); scatter(grid, rng, 6, '#', 14);
  scatter(grid, rng, 7, '#', 18); scatter(grid, rng, 7, 'T', 10);
  scatter(grid, rng, 8, '^', 22); scatter(grid, rng, 8, '*', 16);
  // Peaks ring the whole pass.
  for (let x = 0; x < W; x++) { grid[0][x] = '^'; grid[H - 1][x] = '^'; }
  for (let y = 0; y < H; y++) { grid[y][0] = '^'; grid[y][W - 1] = '^'; }

  // Trails last, so the nine regions are always connected.
  for (const [a, b] of LINKS) carveTrail(grid, centerOf(a), centerOf(b));

  const taken = new Set();
  const start = { x: centerOf(0).x - 5, y: centerOf(0).y };
  grid[start.y][start.x] = '<';
  taken.add(`${start.x},${start.y}`);

  // Gates sit on shortcuts. The long way round always exists; it is
  // simply where the wolves are. That is the gear decision.
  const fordGate = { x: centerOf(1).x - 4, y: centerOf(1).y + 2 };
  grid[fordGate.y][fordGate.x] = ':';
  grid[fordGate.y][fordGate.x + 1] = '~'; grid[fordGate.y][fordGate.x - 1] = '~';
  const iceGate = { x: centerOf(5).x, y: centerOf(5).y - 4 };
  grid[iceGate.y][iceGate.x] = 'I'; grid[iceGate.y][iceGate.x + 1] = 'I';
  const bridge = { x: centerOf(1).x, y: centerOf(1).y };
  grid[bridge.y][bridge.x] = '='; grid[bridge.y + 1][bridge.x] = '=';

  // Gear, placed before the danger it answers, never all of it: pack is 4.
  const gearPlan = [
    ['rope', 0], ['ration', 1], ['crampons', 2], ['lantern', 3],
    ['flask', 3], ['pick', 4], ['ration', 5], ['cloak', 6], ['flask', 7],
  ];
  const gearItems = gearPlan.map(([id, region]) => ({ id, region, ...findSpot(grid, rng, region, taken) }));

  // Objective and clue. The clue is built from the real placements,
  // so it is true by construction — and the tests check it stays true.
  const objectiveRegion = questType === 'beast' ? 7 : 8;
  const objective = findSpot(grid, rng, objectiveRegion, taken);
  if (questType !== 'beast') grid[objective.y][objective.x] = '&';
  const cluePos = { x: centerOf(1).x - 6, y: centerOf(1).y - 2 };
  grid[cluePos.y][cluePos.x] = '?';
  const neededGear = questType === 'beast' ? 'flask' : questType === 'curse' ? 'cloak' : 'crampons';
  const neededAt = gearItems.find((g) => g.id === neededGear);
  const clueText =
    `The ${questType === 'beast' ? 'beast dens' : questType === 'curse' ? 'curse totem stands' : 'relic rests'} ` +
    `in region ${objectiveRegion + 1}, ${REGION_NAMES[objectiveRegion]}. ` +
    `Take the ${neededGear} from region ${neededAt.region + 1} first — ` +
    `${questType === 'beast' ? 'fire drives it out faster than steel' : questType === 'curse' ? 'the wind there wounds the uncloaked' : 'the icefall shortcut saves your legs for the way back'}.`;

  // Enemies by region: a fair ramp, habits matched to terrain.
  const roster = [
    [], ['wolf'], ['wolf', 'bandit'], ['wraith', 'wolf'],
    ['golem', 'wolf'], ['wraith', 'wraith'], ['bandit', 'wraith'],
    ['wolf', 'golem'], ['golem', 'wraith'],
  ];
  const enemies = [];
  roster.forEach((kinds, region) => {
    for (const kind of kinds) {
      const pos = findSpot(grid, rng, region, taken);
      enemies.push({ kind, ...pos, hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp,
        intent: null, slow: 0, stole: false, id: enemies.length });
    }
  });
  if (questType === 'beast') {
    enemies.push({ kind: 'beast', ...objective, hp: ENEMIES.beast.hp,
      maxHp: ENEMIES.beast.hp, intent: null, slow: 0, stole: false, id: enemies.length });
  }

  return {
    seed: String(seed), questType, grid, start, exit: start,
    cluePos, clueText, objective, objectiveRegion, gearItems, enemies,
    fordGate, iceGate, bridge,
    regions: REGION_NAMES.map((name, i) => ({ i, name, note: REGION_NOTES[i] })),
  };
}

// Flood-fill over passable ground (gates counted shut): the proof that
// all nine regions connect even before any gear is found.
export function reachableRegions(world, passable) {
  const seen = new Set([`${world.start.x},${world.start.y}`]);
  const queue = [world.start];
  const regions = new Set([0]);
  while (queue.length) {
    const { x, y } = queue.pop();
    regions.add(regionAt(x, y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key)) continue;
      if (!passable(world.grid[ny][nx])) continue;
      seen.add(key); queue.push({ x: nx, y: ny });
    }
  }
  return regions;
}
