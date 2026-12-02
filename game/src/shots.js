// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh race, steered by the autopilot, so the frame is what a real
// game looks like and the same seed always gives the same frame. The seed does not
// change the circuit — it only exists so the shot URL matches shots.json.

import { STEP } from './config.js';
import { autopilotDrive, resetRace, stepRace } from './race.js';
import { SCREEN_PLAY, SCREEN_RESULTS, SCREEN_TITLE } from './render.js';

/** Seconds the title scene idles on the grid before the shot is taken. */
const START_SECONDS = 5;
/** Seconds of racing the play scene shows (about a lap and a half in). */
const PLAY_SECONDS = 26;
/** Hard cap on the end scene's race, in seconds, so a stuck pilot cannot loop forever. */
const END_LIMIT_SECONDS = 600;

/**
 * Set `race` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, race) {
  resetRace(race);
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      stepRace(race, { throttle: false, brake: false, steer: 0 });
    }
    return { screen: SCREEN_TITLE };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    stepRace(race, autopilotDrive(race));
    if (race.finished) break;
    if (name === 'play' && race.raceTime >= PLAY_SECONDS) break;
  }
  return { screen: race.finished ? SCREEN_RESULTS : SCREEN_PLAY };
}
