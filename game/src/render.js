// Everything the eye sees: the pitch and its markings, the crowd, the players,
// the ball with its shadow, the scoreboard and the banners. No game logic here.
import {
  BALL_RADIUS, CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_DEPTH, GOAL_HALF, PITCH,
  PLAYER_RADIUS, TEAM_COLOURS, TEAM_NAMES,
} from './config.js';
import { CENTRE_X, CENTRE_Y, GOAL_Y0, GOAL_Y1 } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function formatClock(seconds) {
  const left = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const scale = { x: 1, y: 1 };
  let crowdDots = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    scale.x = canvas.width / CANVAS_WIDTH;
    scale.y = canvas.height / CANVAS_HEIGHT;
    // One fixed crowd, seeded by position alone, so it never shimmers.
    crowdDots = [];
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 46; x += 1) {
        crowdDots.push({
          x: 14 + x * 21 + (y % 2) * 9,
          y: 78 + y * 15,
          hue: (x * 37 + y * 91) % 360,
          phase: ((x * 13 + y * 29) % 100) / 100,
        });
        crowdDots.push({
          x: 14 + x * 21 + (y % 2) * 9,
          y: 556 + y * 15,
          hue: (x * 53 + y * 71) % 360,
          phase: ((x * 17 + y * 41) % 100) / 100,
        });
      }
    }
  }

  function drawPitch() {
    ctx.fillStyle = '#1f7a37';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = '#1c6e32';
      ctx.fillRect((PITCH.left + (i * (PITCH.right - PITCH.left)) / 10) * scale.x, PITCH.top * scale.y, ((PITCH.right - PITCH.left) / 10) * scale.x, (PITCH.bottom - PITCH.top) * scale.y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2 * scale.x;
    ctx.strokeRect(PITCH.left * scale.x, PITCH.top * scale.y, (PITCH.right - PITCH.left) * scale.x, (PITCH.bottom - PITCH.top) * scale.y);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CENTRE_X * scale.x, PITCH.top * scale.y);
    ctx.lineTo(CENTRE_X * scale.x, PITCH.bottom * scale.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE_X * scale.x, CENTRE_Y * scale.y, 62 * scale.x, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(CENTRE_X * scale.x, CENTRE_Y * scale.y, 4 * scale.x, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const boxX = side === 0 ? PITCH.left : PITCH.right - 110;
      ctx.strokeRect(boxX * scale.x, (CENTRE_Y - 110) * scale.y, 110 * scale.x, 220 * scale.y);
      const arcX = side === 0 ? PITCH.left + 110 : PITCH.right - 110;
      ctx.beginPath();
      ctx.arc(arcX * scale.x, CENTRE_Y * scale.y, 52 * scale.x, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
    }
    // Goals: white posts and a net.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.left : PITCH.right;
      const depth = side === 0 ? -GOAL_DEPTH : GOAL_DEPTH;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect((gx + Math.min(0, depth)) * scale.x, GOAL_Y0 * scale.y, GOAL_DEPTH * scale.x, (GOAL_Y1 - GOAL_Y0) * scale.y);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * scale.x;
      ctx.beginPath();
      ctx.moveTo(gx * scale.x, GOAL_Y0 * scale.y);
      ctx.lineTo((gx + depth) * scale.x, GOAL_Y0 * scale.y);
      ctx.lineTo((gx + depth) * scale.x, GOAL_Y1 * scale.y);
      ctx.lineTo(gx * scale.x, GOAL_Y1 * scale.y);
      ctx.stroke();
    }
  }

  function drawCrowd(state, now) {
    const excitement = state.crowd;
    for (const dot of crowdDots) {
      const jump = Math.sin(now / 130 + dot.phase * Math.PI * 2) * (2 + excitement * 7);
      ctx.fillStyle = `hsl(${dot.hue} 65% ${excitement > 0.7 ? 62 : 48}%)`;
      ctx.beginPath();
      ctx.arc(dot.x * scale.x, (dot.y - Math.max(0, jump)) * scale.y, 4.4 * scale.x, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayers(state) {
    for (const player of state.players) {
      const colour = TEAM_COLOURS[player.team];
      // Ring under the player you control; a stamina bar under them too.
      if (player.controlled) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3 * scale.x;
        ctx.beginPath();
        ctx.arc(player.x * scale.x, player.y * scale.y, (PLAYER_RADIUS + 5) * scale.x, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect((player.x - 16) * scale.x, (player.y + 20) * scale.y, 32 * scale.x, 5 * scale.y);
        ctx.fillStyle = player.stamina > 30 ? '#7dff6a' : '#ff9a3d';
        ctx.fillRect((player.x - 16) * scale.x, (player.y + 20) * scale.y, 32 * (player.stamina / 100) * scale.x, 5 * scale.y);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(player.x * scale.x, (player.y + 11) * scale.y, 12 * scale.x, 4 * scale.y, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(player.x * scale.x, player.y * scale.y, PLAYER_RADIUS * scale.x, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2 * scale.x;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${13 * scale.x}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x * scale.x, (player.y + 0.5) * scale.y);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z * scale.y;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x * scale.x, (ball.y + 7) * scale.y, 8 * scale.x, 3.4 * scale.y, 0, 0, Math.PI * 2);
    ctx.fill();
    const radius = (BALL_RADIUS + ball.z * 0.02) * scale.x;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x * scale.x, (ball.y - lift) * scale.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4 * scale.x;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x * scale.x, (ball.y - lift) * scale.y, 3 * scale.x, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    const barY = 8 * scale.y;
    const barH = 52 * scale.y;
    ctx.fillStyle = 'rgba(8,20,12,0.85)';
    ctx.fillRect(0, barY, canvas.width, barH);
    ctx.font = `bold ${26 * scale.x}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAM_COLOURS[0];
    ctx.fillText(TEAM_NAMES[0], 150 * scale.x, (barY + barH / 2) * 1 + 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, 480 * scale.x, barY + barH / 2);
    ctx.fillStyle = TEAM_COLOURS[1];
    ctx.fillText(TEAM_NAMES[1], 810 * scale.x, barY + barH / 2);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold ${22 * scale.x}px system-ui, sans-serif`;
    ctx.fillText(formatClock(state.clock), 480 * scale.x, barY + barH + 14 * scale.y);
  }

  function drawBanner(text, subtext) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, (CENTRE_Y - 62) * scale.y, canvas.width, 124 * scale.y);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold ${54 * scale.x}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CENTRE_X * scale.x, CENTRE_Y * scale.y - 12 * scale.y);
    if (subtext) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `${22 * scale.x}px system-ui, sans-serif`;
      ctx.fillText(subtext, CENTRE_X * scale.x, CENTRE_Y * scale.y + 34 * scale.y);
    }
  }

  function drawOverlay(title, lines) {
    ctx.fillStyle = 'rgba(6,18,10,0.78)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffd23e';
    ctx.font = `bold ${44 * scale.x}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, CENTRE_X * scale.x, 190 * scale.y);
    ctx.fillStyle = '#ffffff';
    ctx.font = `${20 * scale.x}px system-ui, sans-serif`;
    lines.forEach((line, index) => {
      ctx.fillText(line, CENTRE_X * scale.x, (250 + index * 32) * scale.y);
    });
  }

  function draw(state, screen, best) {
    resize();
    const now = performance.now();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawPitch();
    drawCrowd(state, now);
    drawPlayers(state);
    drawBall(state);
    drawScoreboard(state);
    if (state.phase === 'celebrate') drawBanner(state.message, 'Penonton berdiri! Tekan apa saja untuk lanjut menonton');
    if (screen === SCREEN_TITLE) {
      drawOverlay('SEPAK KAMPUNG', [
        'Piala RT · 5 lawan 5 · 2 menit · gol terbanyak menang',
        'Gerak: WASD / panah · Tembak: Spasi · Umpan: X atau klik teman',
        'Lari cepat: Shift (pakai stamina) · Jeda: P',
        'Klik atau tekan Enter untuk mulai',
        best > 0 ? `Skor terbaikmu: ${best} gol dalam satu laga` : 'Belum ada laga yang dimainkan',
      ]);
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('JEDA', ['Tekan P atau Enter untuk lanjut main']);
    } else if (screen === SCREEN_OVER) {
      const winner = state.score[0] === state.score[1] ? 'SERI!' : state.score[0] > state.score[1] ? 'MERAH MENANG!' : 'BIRU MENANG!';
      drawOverlay('FULL TIME', [
        `${TEAM_NAMES[0]} ${state.score[0]} - ${state.score[1]} ${TEAM_NAMES[1]} · ${winner}`,
        'Tekan Enter untuk main lagi',
      ]);
    }
  }

  resize();
  return { draw };
}
