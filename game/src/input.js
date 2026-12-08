// Keyboard and mouse, read once per frame. WASD or arrows move, Space shoots,
// X passes to the teammate ahead, Shift sprints, P pauses, Enter starts.
// Clicking a teammate passes to them; clicking anywhere else passes that way.
import { TEAM_RED } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;

  function onKeyDown(event) {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_SHOOT | ACTION_CONFIRM;
    if (event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyX') actions |= ACTION_PASS;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouse(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
    actions |= ACTION_PASS;
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onMouse);
  window.addEventListener('blur', onBlur);

  return {
    // Normalised move direction from the keys held down.
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    // A click since the last read, in canvas pixels, or null.
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}

// The teammate of `team` nearest to a point: what a click-to-pass aims at.
export function nearestTeammate(players, team, point) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team || player.role === 'GK') continue;
    const distance = Math.hypot(player.x - point.x, player.y - point.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

export { TEAM_RED };
