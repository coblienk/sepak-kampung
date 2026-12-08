// The screenshot scenes behind ?shot=kickoff|play|goal|fulltime. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, with the AI
// running both sides, so the frame is what a real match looks like and the same
// seed always gives the same frame. The goal scene keeps playing until red scores.
import { STEP } from './config.js';
import { EVENT_END, EVENT_GOAL_RED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Run the world forward `seconds`, both sides on AI, and report the events seen. */
function simulate(world, seconds) {
  let events = 0;
  const steps = Math.round(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    events |= world.step(SAMPLE, null);
    if (events & EVENT_END) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * kickoff: just after kickoff. play: mid-match, ball moving upfield.
 * goal: the moment red scores. fulltime: the final whistle with a score.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, 24);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Play on until red finds the net, restarting the match if it ends
    // goalless, then freeze the celebration frame: ball in the net, crowd
    // up, banner showing. Bounded so a screenshot can never hang.
    let waited = 0;
    const limit = 240 / SAMPLE;
    while (waited < limit) {
      const events = world.step(SAMPLE, null);
      waited += 1;
      if (events & EVENT_GOAL_RED) break;
      if (events & EVENT_END) world.reset();
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'fulltime') {
    // A whole match at full speed; the clock runs out and the whistle goes.
    simulate(world, 130);
    return { screen: SCREEN_OVER };
  }
  // kickoff (and any unknown name): a few seconds in, teams in formation.
  simulate(world, 4);
  return { screen: SCREEN_TITLE };
}
