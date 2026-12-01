// Screenshot scenes behind ?shot=cover|action|title|over. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (turn the ship toward the most dangerous meteor —
// the one nearest the star), so the frame is what a real game looks like and
// the same seed always gives the same frame. The "over" scene's pilot steers
// badly on purpose, so the star takes its three hits and the game-over
// screen shows a real final score.

import { FIELD } from './config.js';
import { makeWorld, startGame, stepWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, EVENT_OVER } from './world.js';
import { distanceToStar } from './meteors.js';
import { angleDelta } from './ship.js';

export const STEP = 1 / 60;

// How long each scene may play before its frame is taken.
const COVER_MAX_SECONDS = 90;
const ACTION_MAX_SECONDS = 150;
const END_LIMIT_SECONDS = 300;
// The "over" scene first plays well to earn a real score, then stops firing.
const OVER_SCORE_TARGET = 400;
const OVER_SKILLFUL_SECONDS = 60;

/** Turn toward the meteor closest to the star; idle pilots never save it. */
function autopilot(world, skillful) {
  if (!skillful) return { left: false, right: false, mouseAngle: null };
  let target = null;
  let bestDistance = Infinity;
  for (const meteor of world.meteors) {
    if (!meteor.active) continue;
    const distance = distanceToStar(meteor);
    if (distance < bestDistance) {
      bestDistance = distance;
      target = meteor;
    }
  }
  if (!target) return { left: false, right: false, mouseAngle: null };
  const want = Math.atan2(target.y - FIELD.centreY, target.x - FIELD.centreX);
  const delta = angleDelta(world.ship.angle, want);
  return { left: delta < -0.05, right: delta > 0.05, mouseAngle: null };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * `seed` fixes the whole run, so the screenshots are reproducible. The
 * mid-play scenes stop as soon as the frame is busy — several meteors on
 * screen, a bolt in flight, no wave banner — instead of at a fixed time,
 * so the cover never lands on an empty between-wave pause.
 */
export function stageShot(name, world, seed = 7) {
  const fresh = makeWorld(seed);
  fresh.best = world.best;
  Object.assign(world, fresh);
  if (name === 'title') {
    // Park the ship at the bottom of the ring so it never sits on the title.
    world.ship.angle = Math.PI / 2;
    return { screen: SCREEN_TITLE };
  }
  startGame(world);
  if (name === 'over') {
    // Phase one: play well and bank a real score.
    for (let index = 0; index < OVER_SKILLFUL_SECONDS / STEP; index += 1) {
      if (world.score >= OVER_SCORE_TARGET) break;
      const event = stepWorld(world, autopilot(world, true), STEP, true);
      if (event & EVENT_OVER) break;
    }
    // Phase two: the cannon goes silent and the pilot gives up — the star
    // takes its three hits and the game-over screen shows the banked score.
    world.autoFire = false;
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const event = stepWorld(world, autopilot(world, false), STEP, true);
      if (event & EVENT_OVER) break;
      if (world.screen !== SCREEN_PLAY) break;
    }
    return { screen: world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  const maxSeconds = name === 'action' ? ACTION_MAX_SECONDS : COVER_MAX_SECONDS;
  const minWave = name === 'action' ? 4 : 2;
  const minMeteors = name === 'action' ? 6 : 4;
  for (let index = 0; index < maxSeconds / STEP; index += 1) {
    const event = stepWorld(world, autopilot(world, true), STEP, true);
    if (event & EVENT_OVER) break;
    if (world.screen !== SCREEN_PLAY) break;
    const busy =
      world.wave >= minWave &&
      world.meteors.length >= minMeteors &&
      world.bolts.length >= 1 &&
      world.betweenTimer <= 0;
    if (busy) break;
  }
  return { screen: world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
}
