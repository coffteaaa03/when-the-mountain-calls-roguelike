// input.js — keyboard turns. Arrows/WASD/hjkl move and bump-attack;
// F arms a shove for the next direction; R/N restart; ? toggles help.

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function bindKeys(handlers) {
  let shoveArmed = false;
  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (DIRS[key]) {
      event.preventDefault();
      const [dx, dy] = DIRS[key];
      if (shoveArmed) {
        shoveArmed = false;
        handlers.act({ type: 'shove', dx, dy });
      } else handlers.act({ type: 'move', dx, dy });
      return;
    }
    switch (key.toLowerCase()) {
      case 'f': shoveArmed = true; handlers.note('Shove armed: press a direction.'); break;
      case 'b': handlers.act({ type: 'brace' }); break;
      case 'e': handlers.act({ type: 'interact' }); break;
      case '.': case ' ': event.preventDefault(); handlers.act({ type: 'wait' }); break;
      case '1': case '2': case '3': case '4':
        handlers.act({ type: 'use', index: Number(key) - 1 }); break;
      case 'r': handlers.restart(); break;
      case 'n': handlers.newSeed(); break;
      case '?': handlers.help(); break;
      default: break;
    }
  });
}
