// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, play,
// paused and full time. ?seed=N fixes the match. ?shot=kickoff|play|goal|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, MATCH_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_END, EVENT_GOAL_BLUE, EVENT_GOAL_RED } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput, nearestTeammate } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle();
    announce('Main! Dua menit, gol terbanyak menang.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const redGoals = world.state.score[0];
    if (redGoals > best) {
      best = redGoals;
      saveBest(best);
    }
    announce(`Full time. Merah ${world.state.score[0]}, Biru ${world.state.score[1]}.`);
  }

  // Actions are read once per frame here and handed to step(): reading them
  // twice would eat the shoot and pass presses before the world sees them.
  let frameActions = 0;
  let pendingPass = null;

  function handleActions(actions) {
    frameActions = actions;
    const click = input.takeClick();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Main lagi.');
    }
    if (screen === SCREEN_PLAY && click) {
      // A click during play is a pass: to the clicked teammate, or that way.
      const target = nearestTeammate(world.state.players, 0, click);
      if (target) {
        const controlled = world.state.players.find((p) => p.controlled);
        if (controlled) {
          // Handled in step() via the pending pass below.
          pendingPass = target;
        }
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null);
      return;
    }
    const direction = input.direction();
    const actions = frameActions;
    frameActions = 0;
    const control = {
      x: direction.x,
      y: direction.y,
      sprint: input.sprinting(),
      shoot: Boolean(actions & ACTION_SHOOT),
      pass: Boolean(actions & ACTION_PASS) || pendingPass !== null,
      passTarget: pendingPass,
    };
    pendingPass = null;
    const events = world.step(STEP, control);
    if (events & EVENT_GOAL_RED) {
      audio.cheer();
      announce('GOOOL! Merah mencetak gol!');
    } else if (events & EVENT_GOAL_BLUE) {
      audio.cheer();
      announce('Gol Biru.');
    }
    if (events & EVENT_END) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions(input.takeActions());
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Sepak Kampung. Tekan Enter atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
