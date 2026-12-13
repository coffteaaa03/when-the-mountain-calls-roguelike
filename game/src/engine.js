// engine.js — keyboard turns: move, bump, brace, shove, use gear.
// Enemies telegraph heavy moves a turn ahead, so an ordinary encounter
// is a priced choice (brace / shove / flask / retreat), never a coin flip.

import { makeRng } from './rng.js';
import { TERRAIN, GEAR, ENEMIES, PLAYER, PACK_LIMIT, QUESTS } from './data.js';
import { generateWorld, regionAt, centerOf } from './world.js';

export function createGame(seed) {
  const world = generateWorld(seed);
  const state = {
    world, seed: world.seed, questType: world.questType,
    player: { ...world.start, hp: PLAYER.hp, maxHp: PLAYER.hp,
      stamina: PLAYER.stamina, pack: [], braced: false },
    turn: 0, phase: 'out', clueRead: false, channel: 0,
    night: false, changes: [], kills: 0, cause: null,
    visited: new Set([0]), log: [], rubbleHits: {},
    rng: makeRng(`play:${seed}`), lastHit: null,
  };
  say(state, `Seed ${state.seed}. Quest: ${QUESTS[state.questType].title}.`);
  say(state, 'Find the clue stone (?) in region 2. It tells the truth.');
  say(state, 'Arrows/WASD move + bump-attack. B brace, F+dir shove, E interact.');
  return state;
}

export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}
export const tileAt = (s, x, y) => s.world.grid[y]?.[x] ?? ' ';
export const enemyAt = (s, x, y) =>
  s.world.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
export const hasGear = (s, id) => s.player.pack.some((p) => p.id === id);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function passableFor(s, x, y) {
  const t = TERRAIN[tileAt(s, x, y)];
  if (!t) return false;
  if (t.gate) return hasGear(s, t.gate);
  return t.passable;
}

function hurtPlayer(s, amount, source) {
  let dmg = amount;
  if (s.player.braced && dmg > 0) {
    // Brace holds for the whole enemy turn: every hit is halved, so the
    // quoted price is the price, even flanked under a telegraphed slam.
    dmg = Math.ceil(dmg / 2);
    say(s, `Braced: ${amount} damage becomes ${dmg}.`);
  }
  s.player.hp -= dmg;
  s.lastHit = source;
  if (s.player.hp <= 0) {
    s.player.hp = 0;
    s.phase = 'dead';
    s.cause = source;
    say(s, `You fall in region ${regionAt(s.player.x, s.player.y) + 1}. The mountain keeps the rest.`);
  }
  return dmg;
}

function hurtEnemy(s, e, amount, how) {
  e.hp -= amount;
  say(s, `${ENEMIES[e.kind].name} takes ${amount} (${how}). HP ${Math.max(0, e.hp)}/${e.maxHp}.`);
  if (e.kind === 'beast' && e.hp <= 6 && e.hp > 0) return driveOutBeast(s, e);
  if (e.hp <= 0) {
    s.kills++;
    say(s, `The ${ENEMIES[e.kind].name} is down.`);
    if (e.kind === 'beast') finishQuest(s);
  }
}

function driveOutBeast(s, e) {
  e.hp = 0;
  say(s, 'Wounded past pride, the beast flees over the ridge. The pass is yours.');
  finishQuest(s);
}

// The way back is a different pass: this is the backtracking beat.
function finishQuest(s) {
  if (s.phase !== 'out') return;
  s.phase = 'return';
  s.night = true;
  const g = s.world.grid;
  const avalanche = { x: 17, y: centerOf(4).y };
  g[avalanche.y][avalanche.x] = '%';
  g[avalanche.y + 1][avalanche.x] = '%';
  g[s.world.bridge.y][s.world.bridge.x] = ':';
  g[s.world.bridge.y + 1][s.world.bridge.x] = ':';
  for (const region of [4, 3, 1]) {
    const c = centerOf(region);
    s.world.enemies.push({ kind: 'wolf', x: c.x + 3, y: c.y - 2, hp: ENEMIES.wolf.hp,
      maxHp: ENEMIES.wolf.hp, intent: null, slow: 0, stole: false,
      id: s.world.enemies.length });
  }
  s.changes = [
    'night fallen (sight 4, lantern 9)',
    'avalanche rubble (%) blocks Narrows',
    'meltwater rose: bridge is ford (:)',
    'fresh wolves hunt the way back',
  ];
  say(s, QUESTS[s.questType].done);
  for (const c of s.changes) say(s, `Changed: ${c}.`);
}

function pickupGear(s) {
  const i = s.world.gearItems.findIndex((g) => g.x === s.player.x && g.y === s.player.y);
  if (i < 0) return;
  const item = s.world.gearItems[i];
  if (s.player.pack.length >= PACK_LIMIT) {
    say(s, `Pack full (${PACK_LIMIT}). The ${GEAR[item.id].name} stays here — choose.`);
    return;
  }
  s.world.gearItems.splice(i, 1);
  s.player.pack.push({ id: item.id, charges: GEAR[item.id].charges ?? null });
  say(s, `Took ${GEAR[item.id].name}: ${GEAR[item.id].blurb}.`);
}

function afterPlayerStep(s) {
  const p = s.player;
  s.visited.add(regionAt(p.x, p.y));
  pickupGear(s);
  const tile = tileAt(s, p.x, p.y);
  if (tile === '&' && s.questType === 'relic' && s.phase === 'out') {
    s.world.grid[p.y][p.x] = '.';
    say(s, 'The Sun Relic is warm through your gloves.');
    finishQuest(s);
  }
  if (tile === '~') {
    say(s, 'Meltwater numbs your legs: 1 damage.');
    hurtPlayer(s, 1, 'the meltwater');
  }
  if (tile === '<' && s.phase === 'return') {
    s.phase = 'won';
    say(s, 'Trailhead. Lamplight, soup, and a story nobody will believe.');
  }
}

export function act(s, action) {
  if (s.phase === 'dead' || s.phase === 'won') return s;
  const p = s.player;
  let spent = false;

  if (action.type === 'move') {
    const nx = p.x + action.dx, ny = p.y + action.dy;
    const foe = enemyAt(s, nx, ny);
    const tile = tileAt(s, nx, ny);
    const t = TERRAIN[tile];
    if (foe) {
      const dmg = PLAYER.bump + (hasGear(s, 'pick') ? 2 : 0);
      hurtEnemy(s, foe, dmg, hasGear(s, 'pick') ? 'iron pick' : 'bump attack');
      spent = true;
    } else if (t?.gate && !hasGear(s, t.gate)) {
      say(s, `${t.name} blocks you. You need ${GEAR[t.gate].name} — or the long way round, where the wolves are.`);
    } else if (tile === '%' && hasGear(s, 'pick')) {
      const key = `${nx},${ny}`;
      s.rubbleHits[key] = (s.rubbleHits[key] ?? 0) + 1;
      if (s.rubbleHits[key] >= 2) {
        s.world.grid[ny][nx] = '.';
        say(s, 'The pick splits the rubble. Trail open.');
      } else say(s, 'Pick bites rubble (1/2). One more turn.');
      spent = true;
    } else if (passableFor(s, nx, ny)) {
      p.x = nx; p.y = ny;
      spent = true;
      if (tile === '*' && !hasGear(s, 'crampons')) {
        const sx = nx + action.dx, sy = ny + action.dy;
        if (passableFor(s, sx, sy) && !enemyAt(s, sx, sy)) {
          p.x = sx; p.y = sy;
          say(s, 'Ice! Without crampons you slide one extra cell.');
        }
      }
      afterPlayerStep(s);
    } else {
      say(s, `${t?.name ?? 'Rock'} blocks the way.`);
    }
  } else if (action.type === 'wait') {
    p.stamina = Math.min(PLAYER.stamina, p.stamina + 3);
    say(s, 'You wait, breath steadying (+3 stamina).');
    spent = true;
  } else if (action.type === 'brace') {
    if (p.stamina < 1) { say(s, 'Too winded to brace. Wait (.) to recover.'); return s; }
    p.stamina -= 1;
    p.braced = true;
    say(s, 'Braced: the next hit against you is halved.');
    spent = true;
  } else if (action.type === 'shove') {
    const foe = enemyAt(s, p.x + action.dx, p.y + action.dy);
    if (!foe) { say(s, 'Nothing there to shove.'); return s; }
    if (p.stamina < 1) { say(s, 'Too winded to shove. Wait (.) to recover.'); return s; }
    p.stamina -= 1;
    const cells = hasGear(s, 'rope') ? 2 : 1;
    let moved = 0;
    for (let i = 0; i < cells; i++) {
      const tx = foe.x + action.dx, ty = foe.y + action.dy;
      if (!passableFor(s, tx, ty) || enemyAt(s, tx, ty)) break;
      foe.x = tx; foe.y = ty; moved++;
    }
    const landing = tileAt(s, foe.x, foe.y);
    if (moved === 0) hurtEnemy(s, foe, PLAYER.shove + 3, 'shoved into rock');
    else if (landing === '~') {
      foe.slow = 2;
      hurtEnemy(s, foe, PLAYER.shove + 4, 'shoved into meltwater, slowed');
    } else hurtEnemy(s, foe, PLAYER.shove, `shoved ${moved} cell${moved > 1 ? 's' : ''}`);
    spent = true;
  } else if (action.type === 'use') {
    const item = p.pack[action.index];
    if (!item) return s;
    if (item.id === 'ration') {
      p.hp = Math.min(p.maxHp, p.hp + 8);
      p.pack.splice(action.index, 1);
      say(s, `Trail ration eaten: +8 HP (now ${p.hp}/${p.maxHp}).`);
      spent = true;
    } else if (item.id === 'flask') {
      const targets = s.world.enemies.filter((e) => e.hp > 0 && dist(e, p) <= 5)
        .sort((a, b) => dist(a, p) - dist(b, p));
      if (!targets.length) { say(s, 'No enemy within flask range (5).'); return s; }
      const c = targets[0];
      item.charges -= 1;
      if (item.charges <= 0) p.pack.splice(action.index, 1);
      say(s, `Ember flask bursts over the ${ENEMIES[c.kind].name}: 6 damage, 3x3.`);
      for (const e of s.world.enemies.filter((e) => e.hp > 0 &&
          Math.abs(e.x - c.x) <= 1 && Math.abs(e.y - c.y) <= 1)) {
        hurtEnemy(s, e, 6, 'ember flask');
      }
      spent = true;
    } else {
      say(s, `${GEAR[item.id].name}: ${GEAR[item.id].blurb}. (Passive — no turn spent.)`);
    }
  } else if (action.type === 'interact') {
    const near = (pos) => Math.abs(pos.x - p.x) + Math.abs(pos.y - p.y) <= 1;
    if (near(s.world.cluePos) && !s.clueRead) {
      s.clueRead = true;
      say(s, `Clue stone: "${s.world.clueText}"`);
      spent = true;
    } else if (s.questType === 'curse' && s.phase === 'out' && near(s.world.objective)) {
      s.channel += 1;
      say(s, `You chant against the wind curse (${s.channel}/3). Hold your ground.`);
      if (s.channel >= 3) {
        s.world.grid[s.world.objective.y][s.world.objective.x] = '.';
        finishQuest(s);
      }
      spent = true;
    } else {
      say(s, 'Nothing to interact with here. Clue stones (?) and quest marks (&) answer to E.');
    }
  }

  if (!spent || s.phase === 'dead' || s.phase === 'won') return s;
  s.turn += 1;
  p.stamina = Math.min(PLAYER.stamina, p.stamina + 1);
  windTurn(s);
  enemyTurn(s);
  p.braced = false;
  return s;
}

function windTurn(s) {
  if (regionAt(s.player.x, s.player.y) !== 6) return;
  if (s.turn % 4 === 3) say(s, 'Wind rising in the Wind Chapel — next turn it shoves east.');
  if (s.turn % 4 === 0) {
    if (hasGear(s, 'cloak')) { say(s, 'The gust breaks on your storm cloak.'); return; }
    const nx = s.player.x + 1;
    if (passableFor(s, nx, s.player.y) && !enemyAt(s, nx, s.player.y)) {
      s.player.x = nx;
      say(s, 'The wind shoves you one cell east (a cloak would stop this).');
      afterPlayerStep(s);
    }
    hurtPlayer(s, 2, 'the wind curse');
  }
}

function lineTiles(from, dx, dy, len) {
  return Array.from({ length: len }, (_, i) => ({ x: from.x + dx * (i + 1), y: from.y + dy * (i + 1) }));
}

function stepToward(s, e) {
  const p = s.player;
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy }))
    .filter((c) => passableFor(s, c.x, c.y) && !enemyAt(s, c.x, c.y) &&
      !(c.x === p.x && c.y === p.y))
    .sort((a, b) => dist(a, p) - dist(b, p));
  if (options.length && dist(options[0], p) < dist(e, p)) {
    e.x = options[0].x; e.y = options[0].y;
    if (tileAt(s, e.x, e.y) === '*' && e.kind === 'wolf' && s.rng.chance(0.5)) {
      say(s, 'A wolf slips on the ice and loses its turn.');
      e.slow = Math.max(e.slow, 1);
    }
  }
}

function clearShot(s, e) {
  let { x, y } = e;
  const p = s.player;
  for (let i = 0; i < 12 && (x !== p.x || y !== p.y); i++) {
    if (x !== p.x) x += Math.sign(p.x - x);
    else y += Math.sign(p.y - y);
    const t = TERRAIN[tileAt(s, x, y)];
    if ((t?.cover || tileAt(s, x, y) === '#') && !(x === p.x && y === p.y)) return false;
  }
  return true;
}

function enemyTurn(s) {
  const p = s.player;
  for (const e of s.world.enemies) {
    if (e.hp <= 0 || s.phase === 'dead') continue;
    const d = dist(e, p);
    if (d > 9 && !e.intent) continue; // the far pass sleeps; fair, readable
    if (e.slow > 0) { e.slow -= 1; continue; }
    const spec = ENEMIES[e.kind];

    if (e.intent) { // telegraphed heavy move lands now
      const hit = e.intent.tiles.some((t) => t.x === p.x && t.y === p.y);
      say(s, hit
        ? `The ${spec.name}'s ${e.intent.name} connects!`
        : `The ${spec.name}'s ${e.intent.name} misses — you read the telegraph.`);
      e.intent = null;
      if (hit) hurtPlayer(s, spec.dmg, `the ${spec.name}`);
      continue;
    }
    if ((e.kind === 'golem' || e.kind === 'beast') && d <= 4 &&
        (e.x === p.x || e.y === p.y)) {
      const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
      const len = e.kind === 'beast' ? 4 : 3;
      e.intent = { name: e.kind === 'beast' ? 'charge' : 'slam',
        tiles: lineTiles(e, dx, dy, len), dmg: spec.dmg };
      say(s, `! The ${spec.name} winds up a ${e.intent.name}: ${spec.dmg} damage on the red line next turn. Move, brace, or shove it.`);
      continue;
    }
    if (e.kind === 'wraith' && d <= 5 && clearShot(s, e)) {
      const dmg = Math.max(0, spec.dmg - (hasGear(s, 'cloak') ? 2 : 0));
      say(s, dmg === 0
        ? 'A chill bolt breaks on your storm cloak (0 damage).'
        : `Ice wraith chill bolt: ${dmg} damage. Pines (T) would block it.`);
      if (dmg) hurtPlayer(s, dmg, 'an ice wraith');
      continue;
    }
    if (d === 1) {
      if (e.kind === 'bandit' && !e.stole) {
        const i = p.pack.findIndex((g) => g.id === 'ration' || g.id === 'flask');
        e.stole = true;
        if (i >= 0) {
          say(s, `The toll bandit snatches your ${GEAR[p.pack[i].id].name} instead of wounding you!`);
          p.pack.splice(i, 1);
          continue;
        }
      }
      let dmg = spec.dmg;
      if (e.kind === 'wolf') {
        const flank = s.world.enemies.some((o) => o !== e && o.kind === 'wolf' &&
          o.hp > 0 && dist(o, p) === 1);
        if (flank) dmg += 2;
        say(s, `Pass wolf bites for ${dmg}${flank ? ' (flanked: +2)' : ''}.`);
      } else say(s, `The ${spec.name} hits for ${dmg}.`);
      hurtPlayer(s, dmg, `the ${spec.name}`);
      continue;
    }
    if (tileAt(s, e.x, e.y) === ',' && e.kind !== 'wraith' && s.turn % 2 === 0) {
      continue; // scree: heavy feet move every other turn
    }
    stepToward(s, e);
  }
}

// The priced options of the current encounter, quoted exactly as the
// engine will resolve them. This is the ordinary-encounter choice.
export function encounterChoices(s) {
  const p = s.player;
  const threats = s.world.enemies.filter((e) => e.hp > 0 && dist(e, p) <= 5)
    .sort((a, b) => (b.intent ? 1 : 0) - (a.intent ? 1 : 0) || dist(a, p) - dist(b, p));
  if (!threats.length) return [];
  const e = threats[0];
  const spec = ENEMIES[e.kind];
  const incoming = e.intent ? e.intent.dmg : spec.dmg +
    (e.kind === 'wolf' && threats.some((o) => o !== e && o.kind === 'wolf' && dist(o, p) === 1) ? 2 : 0);
  const choices = [
    `B Brace: take ${Math.ceil(incoming / 2)} not ${incoming} (${spec.name})`,
  ];
  const adjacent = threats.find((t) => dist(t, p) === 1);
  if (adjacent) {
    const dx = Math.sign(adjacent.x - p.x), dy = Math.sign(adjacent.y - p.y);
    const landing = tileAt(s, adjacent.x + dx, adjacent.y + dy);
    choices.push(landing === '~'
      ? `F+dir Shove: ${PLAYER.shove + 4} dmg into meltwater`
      : `F+dir Shove: ${PLAYER.shove} dmg, make space`);
  }
  if (hasGear(s, 'flask')) {
    const flask = p.pack.find((g) => g.id === 'flask');
    choices.push(`1-4 Flask: 6 dmg, 3x3 (${flask.charges} left)`);
  }
  choices.push(hasGear(s, 'crampons')
    ? 'Retreat on ice (*): you hold, wolves slip'
    : 'Retreat: ice (*) slides you, no crampons');
  choices.push(`Bump: deal ${PLAYER.bump + (hasGear(s, 'pick') ? 2 : 0)}, risk ${incoming} back`);
  return choices.slice(0, 4);
}

export function outcome(s) {
  return {
    result: s.phase === 'won' ? 'QUEST COMPLETE' : s.phase === 'dead' ? 'YOU DIED' : 'RUNNING',
    seed: s.seed, quest: QUESTS[s.questType].title, turns: s.turn,
    regions: `${s.visited.size}/9`, kills: s.kills,
    gear: s.player.pack.map((g) => GEAR[g.id].name).join(', ') || 'none',
    cause: s.cause, hp: `${s.player.hp}/${s.player.maxHp}`,
  };
}
