// Meteors: the rocks that fall on the star. Three size classes, two special
// kinds (armoured takes two hits, splitter breaks into two small ones), each
// with its own colour so the eye reads the threat at a glance. A meteor
// spawns just outside the field on a course for the star, with a little
// sideways drift so no two flights are alike.

import { FIELD, METEOR } from './config.js';

export const KIND_SMALL = 'small';
export const KIND_MEDIUM = 'medium';
export const KIND_LARGE = 'large';

export const COLOURS = {
  [KIND_SMALL]: '#ffb020',
  [KIND_MEDIUM]: '#ff5a3c',
  [KIND_LARGE]: '#ff2e63',
};

// Pick a point on the field's edge and a velocity that carries the meteor
// toward the star, with a sideways wobble.
function spawnPointAndVelocity(rng, wave) {
  const margin = METEOR.spawnMargin;
  const side = rng.int(0, 3);
  let x;
  let y;
  if (side === 0) {
    x = rng.range(-margin, FIELD.width + margin);
    y = -margin;
  } else if (side === 1) {
    x = rng.range(-margin, FIELD.width + margin);
    y = FIELD.height + margin;
  } else if (side === 2) {
    x = -margin;
    y = rng.range(-margin, FIELD.height + margin);
  } else {
    x = FIELD.width + margin;
    y = rng.range(-margin, FIELD.height + margin);
  }
  const dx = FIELD.centreX - x;
  const dy = FIELD.centreY - y;
  const distance = Math.hypot(dx, dy) || 1;
  const speed = rng.range(METEOR.speedMin, METEOR.speedMax) + wave * METEOR.speedPerWave;
  // Sideways drift, up to a third of the inward speed.
  const drift = rng.range(-0.33, 0.33) * speed;
  return {
    x,
    y,
    vx: (dx / distance) * speed + (-dy / distance) * drift,
    vy: (dy / distance) * speed + (dx / distance) * drift,
  };
}

function radiusFor(kind) {
  if (kind === KIND_SMALL) return METEOR.smallRadius;
  if (kind === KIND_LARGE) return METEOR.largeRadius;
  return METEOR.mediumRadius;
}

/** Build one meteor for `wave`. `kind` is optional; without it, size is random. */
export function makeMeteor(rng, wave, kind = null, x = null, y = null, vx = null, vy = null) {
  const chosen = kind ?? rng.pick([KIND_SMALL, KIND_MEDIUM, KIND_MEDIUM, KIND_LARGE]);
  const spawn = spawnPointAndVelocity(rng, wave);
  const armoured = wave >= METEOR.armourWave && chosen !== KIND_SMALL && rng.next() < 0.3;
  const splitter = wave >= METEOR.splitterWave && chosen === KIND_LARGE && rng.next() < 0.45;
  return {
    kind: chosen,
    x: x ?? spawn.x,
    y: y ?? spawn.y,
    vx: vx ?? spawn.vx,
    vy: vy ?? spawn.vy,
    radius: radiusFor(chosen),
    // Spin makes the drawn rock tumble instead of sliding.
    spin: rng.range(-1.6, 1.6),
    angle: rng.range(0, Math.PI * 2),
    armoured,
    splitter,
    // Armoured rocks flash white on the first hit, then break on the second.
    hits: armoured ? 2 : 1,
    flash: 0,
    active: true,
  };
}

/** Move every active meteor one step; tumbling is visual only. Each meteor
 * steers gently toward the star as it flies, so every rock is a real threat:
 * without the steering, a rock with sideways drift could sail past the star
 * and out the far side, and its wave would never clear. */
export function updateMeteors(meteors, dt) {
  for (const meteor of meteors) {
    if (!meteor.active) continue;
    const dx = FIELD.centreX - meteor.x;
    const dy = FIELD.centreY - meteor.y;
    const distance = Math.hypot(dx, dy) || 1;
    const speed = Math.hypot(meteor.vx, meteor.vy);
    // Blend the velocity toward the star: 0.9/s, so the approach angle
    // varies but the rock always arrives.
    const blend = Math.min(1, 0.9 * dt);
    meteor.vx += ((dx / distance) * speed - meteor.vx) * blend;
    meteor.vy += ((dy / distance) * speed - meteor.vy) * blend;
    meteor.x += meteor.vx * dt;
    meteor.y += meteor.vy * dt;
    meteor.angle += meteor.spin * dt;
    if (meteor.flash > 0) meteor.flash -= dt;
    // Safety net: a rock far outside the field is gone, not stuck.
    if (
      meteor.x < -METEOR.spawnMargin * 4 ||
      meteor.x > FIELD.width + METEOR.spawnMargin * 4 ||
      meteor.y < -METEOR.spawnMargin * 4 ||
      meteor.y > FIELD.height + METEOR.spawnMargin * 4
    ) {
      meteor.active = false;
    }
  }
}

/** How far this meteor is from the star's centre, in pixels. */
export function distanceToStar(meteor) {
  return Math.hypot(meteor.x - FIELD.centreX, meteor.y - FIELD.centreY);
}
