// data.js — the pass in tables: nine regions, terrain, gear, enemies, quests.
// Every number the player is asked to weigh lives here, so the panel can
// quote exact damage, exact costs and exact odds before a turn is spent.

export const W = 54;            // whole pass, in cells
export const H = 30;
export const REGION_W = 18;     // 3 x 3 regions of 18 x 10
export const REGION_H = 10;

export const REGION_NAMES = [
  'Trailhead Pines', 'Meltwater Ford', 'Scree Shelf',
  'Lantern Hollow', 'The Narrows', 'Icefall Steps',
  'Wind Chapel', 'Beast Den', 'Summit Shrine',
];

// One line of flavour + one mechanical identity per region.
export const REGION_NOTES = [
  'where every run begins', 'the river runs fast here', 'loose stone slows wolves',
  'dark even at noon', 'one trail, no way around', 'ice over black rock',
  'wind shoves the unwary', 'old bones, fresh tracks', 'the pass ends here',
];

export const TERRAIN = {
  '.': { name: 'trail', color: '#8a7f63', passable: true },
  ',': { name: 'scree', color: '#6f6a5e', passable: true, slowsEnemies: true },
  'T': { name: 'pine', color: '#3f7d4e', passable: false, cover: true },
  '#': { name: 'rock', color: '#5b6068', passable: false },
  '^': { name: 'peak', color: '#aebfd0', passable: false },
  '~': { name: 'meltwater', color: '#3d7ea6', passable: true, hazard: 4 },
  '*': { name: 'ice', color: '#bfe3f2', passable: true, slippery: true },
  '=': { name: 'bridge', color: '#a9804f', passable: true },
  '%': { name: 'rubble', color: '#7a6a55', passable: false, breakable: true },
  'I': { name: 'icefall', color: '#dff4ff', passable: false, gate: 'crampons' },
  ':': { name: 'deep ford', color: '#2c5f7c', passable: false, gate: 'rope' },
  '<': { name: 'trailhead', color: '#ffd97a', passable: true, exit: true },
  '?': { name: 'clue stone', color: '#ffe9a8', passable: false, clue: true },
  '&': { name: 'quest mark', color: '#ffcf5c', passable: true },
  ' ': { name: 'void', color: '#000000', passable: false },
};

// Gear is the build. Pack holds 4; each piece opens a route or an option.
export const GEAR = {
  crampons: { glyph: 'c', name: 'Crampons', color: '#cfe9ff',
    blurb: 'cross icefalls (I); never slip on ice (*)' },
  rope: { glyph: 'r', name: 'Rope & pitons', color: '#e0b184',
    blurb: 'cross deep fords (:); shove +1 cell' },
  lantern: { glyph: 'l', name: 'Storm lantern', color: '#ffd97a',
    blurb: 'see 9 cells at night (bare eyes: 4)' },
  pick: { glyph: 'p', name: 'Iron pick', color: '#d8dde3',
    blurb: '+2 bump damage; break rubble (%) in 2 turns' },
  cloak: { glyph: 'k', name: 'Storm cloak', color: '#9db8d9',
    blurb: '-2 chill/wind; wind cannot shove you' },
  flask: { glyph: 'f', name: 'Ember flask', color: '#ff9a4d', charges: 2,
    blurb: 'throw: 6 damage in a 3x3 burst (2 charges)' },
  ration: { glyph: 'o', name: 'Trail ration', color: '#c9a86a', charges: 1,
    blurb: 'eat: heal 8 HP (1 use)' },
};

export const PACK_LIMIT = 4;
export const PLAYER = { hp: 24, stamina: 6, bump: 4, shove: 2 };

// Ordinary enemies, each with one readable habit. Heavy moves telegraph
// a full turn ahead: intent is drawn on the map and priced in the panel.
export const ENEMIES = {
  wolf: { glyph: 'w', name: 'pass wolf', color: '#c7ccd4', hp: 6, dmg: 3,
    habit: 'flanks: +2 damage if a second wolf is beside you; slips on ice' },
  golem: { glyph: 'G', name: 'cairn golem', color: '#9aa3ad', hp: 14, dmg: 7,
    habit: 'winds up (!) then slams a 3-cell line for 7; slow on scree' },
  wraith: { glyph: 'v', name: 'ice wraith', color: '#a8d8ea', hp: 5, dmg: 2,
    habit: 'chill bolt at range 5; pines (T) block the shot' },
  bandit: { glyph: 'b', name: 'toll bandit', color: '#e08a6d', hp: 8, dmg: 2,
    habit: 'first hit steals a ration or flask instead of wounding' },
  beast: { glyph: 'B', name: 'the pass beast', color: '#ff7a5c', hp: 18, dmg: 5,
    habit: 'charges in a telegraphed line; drive it to 6 HP and it flees' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    verb: 'take the relic (&)',
    done: 'Relic in hand. The pass knows. Get back to the trailhead (<).',
  },
  curse: {
    title: 'Break the Wind Curse',
    verb: 'channel at the totem (&) for 3 turns',
    done: 'The curse breaks like ice on a lake. Get back to the trailhead (<).',
  },
  beast: {
    title: 'Drive Out the Beast',
    verb: 'wound the beast (B) to 6 HP so it flees the pass',
    done: 'The beast is gone over the ridge. Get back to the trailhead (<).',
  },
};

export const QUEST_ORDER = ['relic', 'curse', 'beast'];
