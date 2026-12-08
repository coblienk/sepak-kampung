// The match itself: players, ball, goals, stamina, the clock and the crowd's mood.
// Everything a frame needs, nothing a frame draws.
import {
  BALL_RADIUS, GOAL_DEPTH, GOAL_HALF, KEEPER_SPEED, MATCH_SECONDS, PASS_SPEED,
  PITCH, PLAYER_RADIUS, SHOT_SPEED, SPRINT_DRAIN, SPRINT_SPEED, STAMINA_REGEN,
  TEAM_BLUE, TEAM_RED, WALK_SPEED, DRIBBLE_PUSH,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_RED = 1;
export const EVENT_GOAL_BLUE = 2;
export const EVENT_END = 4;
export const EVENT_KICKOFF = 8;

const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const GOAL_Y0 = CENTRE_Y - GOAL_HALF;
const GOAL_Y1 = CENTRE_Y + GOAL_HALF;
const CELEBRATE_SECONDS = 2.2;
const TOUCH_DISTANCE = PLAYER_RADIUS + BALL_RADIUS + 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Home spots for a 5-a-side side. `attack` is +1 for the team shooting right.
function homeSpots(team) {
  const attack = team === TEAM_RED ? 1 : -1;
  const own = team === TEAM_RED ? PITCH.left : PITCH.right;
  const mid = (PITCH.left + PITCH.right) / 2;
  return [
    { role: 'GK', x: own + attack * 26, y: CENTRE_Y },
    { role: 'DF', x: mid - attack * 165, y: CENTRE_Y - 105 },
    { role: 'DF', x: mid - attack * 165, y: CENTRE_Y + 105 },
    { role: 'FW', x: mid + attack * 55, y: CENTRE_Y - 78 },
    { role: 'FW', x: mid + attack * 55, y: CENTRE_Y + 78 },
  ];
}

function makePlayer(team, index, spot) {
  return {
    team, index, role: spot.role,
    number: index + 1,
    x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
    vx: 0, vy: 0, stamina: 100, hasBall: false, touchAt: -10,
  };
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: CENTRE_X, y: CENTRE_Y, vx: 0, vy: 0, z: 0, vz: 0 },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'kickoff', // kickoff | play | celebrate | fulltime
    phaseTime: 0,
    time: 0,
    goalScorer: -1,
    crowd: 0.25,
    lastTouch: TEAM_RED,
    keeperError: 0,
    message: '',
    seed: 0,
  };

  function resetPositions(kickoffTeam) {
    state.players = [];
    for (const team of [TEAM_RED, TEAM_BLUE]) {
      homeSpots(team).forEach((spot, index) => state.players.push(makePlayer(team, index, spot)));
    }
    state.ball.x = CENTRE_X;
    state.ball.y = CENTRE_Y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.phase = 'kickoff';
    state.phaseTime = 0;
    state.goalScorer = -1;
    // The conceding side kicks off: nudge its nearest forward onto the ball.
    const forward = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    if (forward) {
      forward.x = CENTRE_X - (kickoffTeam === TEAM_RED ? 26 : -26);
      forward.y = CENTRE_Y;
    }
    // Control starts on the red outfield player nearest the ball.
    const first = nearestToBall(TEAM_RED, true);
    for (const player of state.players) player.controlled = player === first;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.crowd = 0.25;
    state.message = '';
    // Each match the keepers stand a little off-centre, so a well-placed
    // shot can beat them even when they read it.
    state.keeperError = random.range(-45, 45);
    resetPositions(TEAM_RED);
  }

  function goalLine(team) {
    return team === TEAM_RED ? PITCH.left : PITCH.right;
  }

  function attackDirection(team) {
    return team === TEAM_RED ? 1 : -1;
  }

  function nearestToBall(team, excludeKeeper) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of state.players) {
      if (player.team !== team) continue;
      if (excludeKeeper && player.role === 'GK') continue;
      const d = distance(player, state.ball);
      if (d < bestDistance) {
        bestDistance = d;
        best = player;
      }
    }
    return best;
  }

  function kickBall(player, tx, ty, speed, lift) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const length = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / length) * speed;
    state.ball.vy = (dy / length) * speed;
    state.ball.z = 0;
    state.ball.vz = lift;
    state.lastTouch = player.team;
  }

  function shoot(player) {
    const goalX = goalLine(player.team === TEAM_RED ? TEAM_BLUE : TEAM_RED);
    // Most shots aim inside the mouth; a few go wide and hit the boards.
    const wide = random.next() < 0.18;
    const aimY = wide
      ? CENTRE_Y + (random.next() < 0.5 ? -1 : 1) * (GOAL_HALF + random.range(15, 55))
      : CENTRE_Y + random.range(-GOAL_HALF * 0.6, GOAL_HALF * 0.6);
    kickBall(player, goalX, aimY, SHOT_SPEED, 260);
  }

  function passTo(player, target) {
    // Lead the receiver slightly so the pass travels to where they run.
    kickBall(player, target.x + target.vx * 0.25, target.y + target.vy * 0.25, PASS_SPEED, 0);
  }

  function bestPassTarget(player) {
    const attack = attackDirection(player.team);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player || mate.role === 'GK') continue;
      const ahead = (mate.x - player.x) * attack;
      const openness = 120 - nearestOpponentDistance(mate);
      const score = ahead * 1.4 - Math.abs(mate.y - player.y) * 0.4 + openness;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function nearestOpponentDistance(player) {
    let best = Infinity;
    for (const other of state.players) {
      if (other.team === player.team) continue;
      best = Math.min(best, distance(player, other));
    }
    return best;
  }

  function movePlayer(player, tx, ty, sprint, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const length = Math.hypot(dx, dy);
    const wantSprint = sprint && player.stamina > 1 && length > 4;
    const base = player.role === 'GK' ? KEEPER_SPEED : WALK_SPEED;
    const speed = wantSprint ? SPRINT_SPEED : base;
    const staminaFactor = 0.55 + 0.45 * (player.stamina / 100);
    if (length > 3) {
      player.vx = (dx / length) * speed * staminaFactor;
      player.vy = (dy / length) * speed * staminaFactor;
    } else {
      player.vx = 0;
      player.vy = 0;
    }
    if (wantSprint) player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
    else player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * dt);
    player.x = clamp(player.x + player.vx * dt, PITCH.left + PLAYER_RADIUS, PITCH.right - PLAYER_RADIUS);
    player.y = clamp(player.y + player.vy * dt, PITCH.top + PLAYER_RADIUS, PITCH.bottom - PLAYER_RADIUS);
  }

  // One AI brain for a team: chase the ball with the nearest outfield player,
  // hold a shifted formation with the rest, shoot or pass when in possession.
  function runTeamAI(team, dt, boost) {
    const chaser = nearestToBall(team, true);
    const keeper = state.players.find((p) => p.team === team && p.role === 'GK');
    const ball = state.ball;
    const goalX = goalLine(team);
    const ownGoalX = goalLine(team === TEAM_RED ? TEAM_BLUE : TEAM_RED);
    for (const player of state.players) {
      if (player.team !== team) continue;
      if (player.role === 'GK') {
        // The keeper guards the line, and dives (sprints) at a fast ball
        // heading for their goal.
        const guardX = ownGoalX + (team === TEAM_RED ? 24 : -24);
        const threat = team === TEAM_RED
          ? ball.vx < -60 && ball.x < 320
          : ball.vx > 60 && ball.x > 640;
        movePlayer(player, guardX, clamp(ball.y + state.keeperError, GOAL_Y0 + 10, GOAL_Y1 - 10), threat, dt);
        continue;
      }
      if (player === chaser) {
        // Intercept a moving ball slightly ahead of it.
        movePlayer(player, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, distance(player, ball) > 130, dt);
      } else {
        // Formation spot, pulled toward the ball when defending, pushed up when attacking.
        const shiftX = (ball.x - CENTRE_X) * 0.38;
        const shiftY = (ball.y - CENTRE_Y) * 0.3;
        movePlayer(player, clamp(player.homeX + shiftX, PITCH.left + 30, PITCH.right - 30), clamp(player.homeY + shiftY, PITCH.top + 30, PITCH.bottom - 30), false, dt);
      }
      // In possession: dribble upfield, shoot in range, pass when pressed.
      if (player === chaser && distance(player, ball) < TOUCH_DISTANCE && ball.z < 14) {
        const goalDistance = Math.hypot(goalX - ball.x, CENTRE_Y - ball.y);
        const pressed = nearestOpponentDistance(player) < 46;
        const shootChance = (boost ? 0.02 : 0.008) * (goalDistance < 280 ? 1 : 0.25);
        if (goalDistance < 320 && random.next() < shootChance) shoot(player);
        else if (pressed && random.next() < 0.03) {
          const target = bestPassTarget(player);
          if (target) passTo(player, target);
        }
      }
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.max(0, 1 - 1.1 * dt);
    ball.vy *= Math.max(0, 1 - 1.1 * dt);
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 520 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    // Top and bottom boards.
    if (ball.y < PITCH.top + BALL_RADIUS) {
      ball.y = PITCH.top + BALL_RADIUS;
      ball.vy = Math.abs(ball.vy) * 0.7;
    }
    if (ball.y > PITCH.bottom - BALL_RADIUS) {
      ball.y = PITCH.bottom - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy) * 0.7;
    }
    // Behind the goal line: in the mouth is a goal, elsewhere it bounces back.
    if (ball.x < PITCH.left + BALL_RADIUS) {
      if (ball.y > GOAL_Y0 && ball.y < GOAL_Y1) return 'goal-blue';
      ball.x = PITCH.left + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * 0.7;
    }
    if (ball.x > PITCH.right - BALL_RADIUS) {
      if (ball.y > GOAL_Y0 && ball.y < GOAL_Y1) return 'goal-red';
      ball.x = PITCH.right - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    return null;
  }

  function touchBall(player) {
    const ball = state.ball;
    if (ball.z > 16) return;
    const d = distance(player, ball);
    if (d >= TOUCH_DISTANCE) return;
    // One touch per player per 0.3 s: the ball cannot be walked into the goal
    // by leaning on it, and a defender gets a real chance to win it back.
    if (state.time - player.touchAt < 0.3) return;
    player.touchAt = state.time;
    if (player.role === 'GK') {
      // The keeper claims it and clears upfield, never dribbles it out.
      // A hard shot beats them more often than not: they only get a hand
      // to about half of the fast ones.
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (ballSpeed > 320 && random.next() > 0.45) return;
      const upfield = player.team === TEAM_RED ? 1 : -1;
      kickBall(player, CENTRE_X + upfield * 200, CENTRE_Y + random.range(-160, 160), 430, 120);
      player.hasBall = true;
      state.lastTouch = player.team;
      return;
    }
    if (state.lastTouch !== player.team) {
      // A tackle: most of the time the defender wins it and knocks it loose.
      if (random.next() < 0.65) {
        const upfield = player.team === TEAM_RED ? 1 : -1;
        kickBall(player, ball.x + upfield * 200, ball.y + random.range(-180, 180), 260, 0);
        player.hasBall = true;
        state.lastTouch = player.team;
      }
      return;
    }
    // Dribble: the ball rides with a moving player, nudged ahead of them.
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > 20) {
      ball.vx = player.vx * DRIBBLE_PUSH;
      ball.vy = player.vy * DRIBBLE_PUSH;
    } else if (Math.hypot(ball.vx, ball.vy) < 30) {
      ball.vx = 0;
      ball.vy = 0;
    }
    player.hasBall = true;
    state.lastTouch = player.team;
  }

  // `control` drives the red team's controlled player (null when the AI runs both
  // sides, as in a screenshot scene): {x, y, sprint, shoot, pass, passTarget}.
  // Returns an event bitmask.
  function step(dt, control) {
    let events = EVENT_NONE;
    state.time += dt;
    state.crowd = Math.max(0.15, state.crowd - dt * 0.05);

    if (state.phase === 'celebrate') {
      state.phaseTime += dt;
      // The crowd keeps jumping while the ball sits in the net.
      state.ball.vx = 0;
      state.ball.vy = 0;
      if (state.phaseTime >= CELEBRATE_SECONDS) {
        resetPositions(state.goalScorer === TEAM_RED ? TEAM_BLUE : TEAM_RED);
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === 'fulltime') return events;
    if (state.phase === 'kickoff') {
      state.phaseTime += dt;
      if (state.phaseTime >= 0.6) {
        state.phase = 'play';
        state.phaseTime = 0;
      }
    }

    if (state.phase === 'play') {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        state.message = 'FULL TIME';
        return events | EVENT_END;
      }
    }

    const controlled = state.players.find((p) => p.team === TEAM_RED && p.controlled);
    for (const player of state.players) player.hasBall = false;

    if (control && controlled) {
      const speed = control.sprint && controlled.stamina > 1 ? SPRINT_SPEED : WALK_SPEED;
      const staminaFactor = 0.55 + 0.45 * (controlled.stamina / 100);
      const length = Math.hypot(control.x, control.y);
      if (length > 0.01) {
        controlled.vx = (control.x / length) * speed * staminaFactor;
        controlled.vy = (control.y / length) * speed * staminaFactor;
      } else {
        controlled.vx = 0;
        controlled.vy = 0;
      }
      if (control.sprint && length > 0.01) controlled.stamina = Math.max(0, controlled.stamina - SPRINT_DRAIN * dt);
      else controlled.stamina = Math.min(100, controlled.stamina + STAMINA_REGEN * dt);
      controlled.x = clamp(controlled.x + controlled.vx * dt, PITCH.left + PLAYER_RADIUS, PITCH.right - PLAYER_RADIUS);
      controlled.y = clamp(controlled.y + controlled.vy * dt, PITCH.top + PLAYER_RADIUS, PITCH.bottom - PLAYER_RADIUS);
      if (control.shoot && distance(controlled, state.ball) < TOUCH_DISTANCE + 14) shoot(controlled);
      if (control.pass) {
        const target = control.passTarget ?? bestPassTarget(controlled);
        if (target && distance(controlled, state.ball) < TOUCH_DISTANCE + 14) passTo(controlled, target);
      }
    }

    // AI runs blue always; red's other four run here when a human controls one,
    // and the whole red side when nobody does (a staged screenshot scene).
    runTeamAI(TEAM_BLUE, dt, false);
    if (!control) {
      runTeamAI(TEAM_RED, dt, true);
    } else {
      const redChaser = nearestToBall(TEAM_RED, true);
    for (const player of state.players) {
      if (player.team !== TEAM_RED || player === controlled) continue;
      if (player.role === 'GK') {
        const guardX = PITCH.left + 24;
        const threat = state.ball.vx < -60 && state.ball.x < 320;
        movePlayer(player, guardX, clamp(state.ball.y + state.keeperError, GOAL_Y0 + 10, GOAL_Y1 - 10), threat, dt);
      } else if (player === redChaser) {
        movePlayer(player, state.ball.x + state.ball.vx * 0.12, state.ball.y + state.ball.vy * 0.12, distance(player, state.ball) > 130, dt);
      } else {
        const shiftX = (state.ball.x - CENTRE_X) * 0.38;
        const shiftY = (state.ball.y - CENTRE_Y) * 0.3;
        movePlayer(player, clamp(player.homeX + shiftX, PITCH.left + 30, PITCH.right - 30), clamp(player.homeY + shiftY, PITCH.top + 30, PITCH.bottom - 30), false, dt);
      }
      if (player === redChaser && distance(player, state.ball) < TOUCH_DISTANCE && state.ball.z < 14) {
        const goalDistance = Math.hypot(PITCH.right - state.ball.x, CENTRE_Y - state.ball.y);
        if (goalDistance < 280 && random.next() < 0.008) shoot(player);
        else if (nearestOpponentDistance(player) < 46 && random.next() < 0.03) {
          const target = bestPassTarget(player);
          if (target) passTo(player, target);
        }
      }
    }
    }

    for (const player of state.players) touchBall(player);

    const goal = stepBall(dt);
    if (goal === 'goal-red' || goal === 'goal-blue') {
      const scorer = goal === 'goal-red' ? TEAM_RED : TEAM_BLUE;
      state.score[scorer] += 1;
      state.goalScorer = scorer;
      state.phase = 'celebrate';
      state.phaseTime = 0;
      state.crowd = 1;
      state.message = scorer === TEAM_RED ? 'GOOOL! MERAH!' : 'GOOOL! BIRU!';
      events |= scorer === TEAM_RED ? EVENT_GOAL_RED : EVENT_GOAL_BLUE;
    }

    // Control switches to the red outfield player nearest the ball.
    if (control) {
      const next = nearestToBall(TEAM_RED, true);
      for (const player of state.players) player.controlled = player === next;
    }
    return events;
  }

  reset();
  return { state, reset, step, shoot, passTo, bestPassTarget, nearestToBall };
}

export { CENTRE_X, CENTRE_Y, GOAL_Y0, GOAL_Y1 };
