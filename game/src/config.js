// Sepak Kampung: every number that shapes the pitch, the players and the match.
// One place to tune the game; nothing here touches the network or the disk.
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 600;

// The pitch, inside the crowd ring. Red defends the left goal, blue the right.
export const PITCH = { left: 70, top: 92, right: 890, bottom: 548 };
export const GOAL_HALF = 46;
export const GOAL_DEPTH = 18;
export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;

export const TEAM_RED = 0;
export const TEAM_BLUE = 1;
export const TEAM_NAMES = ['MERAH', 'BIRU'];
export const TEAM_COLOURS = ['#e33d2e', '#2e6fe3'];
export const TEAM_SHORT = ['MRH', 'BRU'];

// Outfield pace; sprinting is faster but burns stamina.
export const WALK_SPEED = 175;
export const SPRINT_SPEED = 245;
export const KEEPER_SPEED = 165;
export const SPRINT_DRAIN = 30;
export const STAMINA_REGEN = 14;
export const SHOT_SPEED = 560;
export const PASS_SPEED = 400;
export const DRIBBLE_PUSH = 1.18;

export const BEST_KEY = 'sepak-kampung-best';
export const CROWD_ROWS = 3;
