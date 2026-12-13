// playtest.mjs — seeded headless checks: nine connected regions, clue
// truth, gear gating, telegraphed choices, backtrack change, death report.
// Run: node tests/playtest.mjs

import { createGame, act, encounterChoices, outcome, passableFor } from '../game/src/engine.js';
import { generateWorld, reachableRegions, regionAt, centerOf } from '../game/src/world.js';
import { TERRAIN, REGION_NAMES } from '../game/src/data.js';
import { shotState, seedForQuest } from '../game/src/shots.js';

let passed = 0, failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  ok ? passed++ : failed++;
};

// 1. Determinism + connectivity + one quest, across 60 seeds.
const quests = new Set();
let connected = 0, deterministic = 0;
for (let n = 1; n <= 60; n++) {
  const a = generateWorld(`pass-${n}`), b = generateWorld(`pass-${n}`);
  quests.add(a.questType);
  if (JSON.stringify(a.grid) === JSON.stringify(b.grid) && a.clueText === b.clueText) deterministic++;
  const regions = reachableRegions(a, (g) => TERRAIN[g].passable);
  if (regions.size === 9) connected++;
}
check('same seed, same pass (60 seeds)', deterministic === 60, `${deterministic}/60`);
check('nine regions connected with gates shut (60 seeds)', connected === 60, `${connected}/60`);
check('all three quest types occur', quests.size === 3, [...quests].join(', '));

// 2. Clue truth: named region holds the objective; named gear exists there.
let clueTrue = 0;
for (let n = 1; n <= 60; n++) {
  const w = generateWorld(`pass-${n}`);
  const regionOk = w.clueText.includes(`region ${w.objectiveRegion + 1}`) &&
    w.clueText.includes(REGION_NAMES[w.objectiveRegion]) &&
    regionAt(w.objective.x, w.objective.y) === w.objectiveRegion;
  const gearOk = w.gearItems.some((g) => w.clueText.includes(g.id) &&
    w.clueText.includes(`region ${g.region + 1}`));
  if (regionOk && gearOk) clueTrue++;
}
check('clue is true: objective + gear regions (60 seeds)', clueTrue === 60, `${clueTrue}/60`);

// 3. Gear gates danger: icefall shut without crampons, open with them.
{
  const s = createGame(seedForQuest('relic'));
  const gate = s.world.iceGate;
  const shut = !passableFor(s, gate.x, gate.y);
  s.player.pack.push({ id: 'crampons', charges: null });
  check('icefall gate: shut barefoot, open with crampons',
    shut && passableFor(s, gate.x, gate.y));
  const ford = s.world.fordGate;
  const fordShut = !passableFor(s, ford.x, ford.y);
  s.player.pack.push({ id: 'rope', charges: null });
  check('deep ford gate: shut without rope, open with it',
    fordShut && passableFor(s, ford.x, ford.y));
}

// 4. Each quest can be finished, and finishing changes the pass.
for (const quest of ['relic', 'curse', 'beast']) {
  const s = createGame(seedForQuest(quest));
  s.player.pack.push({ id: 'lantern', charges: null });
  const o = s.world.objective;
  if (quest === 'relic') {
    s.player.x = o.x - 1; s.player.y = o.y;
    act(s, { type: 'move', dx: 1, dy: 0 });
  } else if (quest === 'curse') {
    s.player.x = o.x - 1; s.player.y = o.y;
    for (let i = 0; i < 3; i++) act(s, { type: 'interact' });
  } else {
    const beast = s.world.enemies.find((e) => e.kind === 'beast');
    s.player.x = beast.x - 1; s.player.y = beast.y;
    s.player.pack.push({ id: 'flask', charges: 2 });
    act(s, { type: 'use', index: 1 }); // 6 dmg
    act(s, { type: 'move', dx: 1, dy: 0 }); // bump 4
    act(s, { type: 'move', dx: 1, dy: 0 }); // bump 4 -> 4 HP, flees
  }
  check(`${quest}: quest finishes into return phase`, s.phase === 'return', `phase=${s.phase}`);
  check(`${quest}: pass changed (night, avalanche, flood, wolves)`,
    s.night && s.changes.length === 4 &&
    s.world.grid[centerOf(4).y][17] === '%' &&
    s.world.grid[s.world.bridge.y][s.world.bridge.x] === ':');
}

// 5. Ordinary encounter: priced choices; brace and shove resolve as quoted.
{
  const s = shotState('cover');
  const choices = encounterChoices(s);
  check('cover encounter offers 4 priced choices', choices.length === 4, choices.join(' | '));
  const hpBefore = s.player.hp;
  act(s, { type: 'brace' });
  check('brace turn: slam 7->4 and both flanked bites 5->3, all halved',
    s.player.hp === hpBefore - 4 - 3 - 3 && s.log.some((l) => l.includes('Braced: 7')),
    `hp ${hpBefore}->${s.player.hp}`);
  const s2 = shotState('cover');
  const wolf = s2.world.enemies.find((e) => e.kind === 'wolf' && e.x === s2.player.x + 1);
  const wolfHp = wolf.hp;
  act(s2, { type: 'shove', dx: 1, dy: 0 });
  check('shove into meltwater: 6 damage + slowed, as quoted',
    wolf.hp === wolfHp - 6 && wolf.slow >= 1, `wolf hp ${wolfHp}->${wolf.hp}`);
}

// 6. Death ends the run with an outcome report; win reaches the trailhead.
{
  const s = shotState('outcome');
  const o = outcome(s);
  check('death ends run + outcome report',
    s.phase === 'dead' && o.result === 'YOU DIED' && !!o.cause && o.seed === s.seed,
    `${o.result}, killed by ${o.cause}, seed ${o.seed}`);
  const w = shotState('return');
  w.player.x = w.world.exit.x + 1; w.player.y = w.world.exit.y;
  act(w, { type: 'move', dx: -1, dy: 0 });
  check('return to trailhead wins', w.phase === 'won', outcome(w).result);
}

// 7. A full greedy walk: BFS to clue, gear, objective, home (relic seed).
{
  const s = createGame(seedForQuest('relic'));
  s.player.hp = 999; // walk test measures reachability, not balance
  const walkTo = (tx, ty, maxSteps = 400) => {
    for (let step = 0; step < maxSteps; step++) {
      if (s.player.x === tx && s.player.y === ty) return true;
      const prev = new Map([[`${s.player.x},${s.player.y}`, null]]);
      const queue = [{ x: s.player.x, y: s.player.y }];
      while (queue.length) {
        const c = queue.shift();
        if (c.x === tx && c.y === ty) break;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = c.x + dx, ny = c.y + dy, key = `${nx},${ny}`;
          if (prev.has(key) || !passableFor(s, nx, ny)) continue;
          prev.set(key, c); queue.push({ x: nx, y: ny });
        }
      }
      if (!prev.has(`${tx},${ty}`)) return false;
      let node = { x: tx, y: ty };
      while (prev.get(`${node.x},${node.y}`) &&
             !(prev.get(`${node.x},${node.y}`).x === s.player.x &&
               prev.get(`${node.x},${node.y}`).y === s.player.y)) {
        node = prev.get(`${node.x},${node.y}`);
      }
      act(s, { type: 'move', dx: node.x - s.player.x, dy: node.y - s.player.y });
    }
    return s.player.x === tx && s.player.y === ty;
  };
  const clueOk = walkTo(s.world.cluePos.x, s.world.cluePos.y + 1);
  act(s, { type: 'interact' });
  const crampons = s.world.gearItems.find((g) => g.id === 'crampons');
  const gearOk = walkTo(crampons.x, crampons.y);
  const questOk = walkTo(s.world.objective.x, s.world.objective.y);
  const homeOk = walkTo(s.world.exit.x, s.world.exit.y, 600);
  check('full walk: clue -> crampons -> relic -> home',
    clueOk && s.clueRead && gearOk && questOk && homeOk && s.phase === 'won',
    `clue=${clueOk} gear=${gearOk} quest=${questOk} home=${homeOk} phase=${s.phase} turns=${s.turn}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
