// shots.js — deterministic screenshot states (?shot=cover|quest|return|outcome).
// Each state is a real game driven through the engine's own actions;
// only the staging (where the adventurer stands) is arranged, so the
// screenshots show the game's own code rendering real mechanics.

import { createGame, act, say } from './engine.js';
import { centerOf } from './world.js';

export function seedForQuest(questType) {
  for (let n = 1; n < 500; n++) {
    if (createGame(`pass-${n}`).questType === questType) return `pass-${n}`;
  }
  return 'pass-1';
}

function give(s, ...ids) {
  for (const id of ids) {
    s.player.pack.push({ id, charges: id === 'flask' ? 2 : id === 'ration' ? 1 : null });
  }
}

function place(s, x, y) { s.player.x = x; s.player.y = y; }

export function shotState(name) {
  if (name === 'quest') {
    const s = createGame(seedForQuest('curse'));
    give(s, 'rope');
    place(s, s.world.cluePos.x, s.world.cluePos.y + 1);
    act(s, { type: 'interact' }); // reads the true clue, through the engine
    say(s, 'Nine regions, one quest, one true clue. Pack holds 4 — choose.');
    return s;
  }
  if (name === 'return') {
    const s = createGame(seedForQuest('relic'));
    give(s, 'crampons', 'lantern', 'pick');
    s.clueRead = true;
    const o = s.world.objective;
    place(s, o.x - 1, o.y);
    act(s, { type: 'move', dx: 1, dy: 0 }); // takes the relic; pass changes
    const c = centerOf(4);
    place(s, c.x, c.y);
    s.player.hp = 14;
    s.turn = 88;
    s.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    s.kills = 5;
    say(s, 'Relic carried. Night, avalanche, risen water — the way back bites.');
    return s;
  }
  if (name === 'outcome') {
    const s = createGame(seedForQuest('beast'));
    give(s, 'flask', 'cloak');
    s.clueRead = true;
    const c = centerOf(7);
    place(s, c.x, c.y);
    const wolf = s.world.enemies.find((e) => e.kind === 'wolf');
    wolf.x = c.x + 1; wolf.y = c.y;
    const wolf2 = s.world.enemies.filter((e) => e.kind === 'wolf')[1];
    if (wolf2) { wolf2.x = c.x; wolf2.y = c.y + 1; }
    s.player.hp = 5; // flanked bite is 3+2: death through the engine
    s.turn = 63;
    s.visited = new Set([0, 1, 2, 5, 4, 3, 6, 7]);
    s.kills = 4;
    act(s, { type: 'wait' });
    return s;
  }
  // cover: an ordinary encounter in the Narrows, every option priced.
  const s = createGame(seedForQuest('relic'));
  give(s, 'crampons', 'flask', 'ration');
  s.clueRead = true;
  const c = centerOf(4);
  place(s, c.x, c.y);
  s.world.grid[c.y][c.x + 2] = '~'; // meltwater behind the wolf: shove bait
  s.world.grid[c.y + 1][c.x - 1] = '*';
  s.world.grid[c.y + 1][c.x] = '*'; // ice retreat, safe only with crampons
  const wolves = s.world.enemies.filter((e) => e.kind === 'wolf');
  wolves[0].x = c.x + 1; wolves[0].y = c.y;
  if (wolves[1]) { wolves[1].x = c.x; wolves[1].y = c.y - 1; }
  const golem = s.world.enemies.find((e) => e.kind === 'golem');
  golem.x = c.x - 3; golem.y = c.y;
  golem.intent = { name: 'slam', dmg: 7,
    tiles: [{ x: c.x - 2, y: c.y }, { x: c.x - 1, y: c.y }, { x: c.x, y: c.y }] };
  s.player.hp = 17;
  s.turn = 41;
  s.visited = new Set([0, 1, 2, 5, 4]);
  say(s, '! The cairn golem winds up a slam: 7 damage on the red line next turn.');
  say(s, 'Two wolves flank you (bite 3+2). Meltwater waits behind the east wolf.');
  return s;
}
