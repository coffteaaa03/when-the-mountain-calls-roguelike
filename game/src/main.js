// main.js — boot: seed from the URL (?seed=), screenshot states (?shot=),
// keyboard turns, one canvas. No network, no assets, plays offline.

import { createGame, act, say } from './engine.js';
import { draw, VIEW } from './render.js';
import { bindKeys } from './input.js';
import { shotState } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

let state = params.get('shot')
  ? shotState(params.get('shot'))
  : createGame(params.get('seed') || `pass-${Math.floor(Math.random() * 9000 + 1000)}`);

function render() {
  draw(ctx, state);
  const status = document.getElementById('status');
  if (status) status.textContent = state.log[state.log.length - 1] ?? '';
}

bindKeys({
  act(action) { act(state, action); render(); },
  note(text) { say(state, text); render(); },
  restart() { state = createGame(state.seed); render(); },
  newSeed() { state = createGame(`pass-${Math.floor(Math.random() * 9000 + 1000)}`); render(); },
  help() { state.help = !state.help; render(); },
});

render();
