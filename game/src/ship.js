// The orbiter: one small ship riding the ring around the star. It never
// stops moving with the keys — left and right swing it around the ring — and
// the mouse points it at an angle, the ship swinging the short way round.
// It auto-fires at the nearest meteor in range, so the player's whole job is
// being in the right place at the right time.

import { FIELD, SHIP } from './config.js';

/** The shortest signed turn from `from` to `to`, in radians. */
export function angleDelta(from, to) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export function makeShip() {
  return {
    // Angle around the star; -PI/2 is straight up.
    angle: -Math.PI / 2,
    fireTimer: 0,
    // A little banking tilt drawn while the ship swings.
    bank: 0,
  };
}

/** Where the ship sits on the ring, from its angle. */
export function shipPosition(ship) {
  return {
    x: FIELD.centreX + Math.cos(ship.angle) * FIELD.orbitRadius,
    y: FIELD.centreY + Math.sin(ship.angle) * FIELD.orbitRadius,
  };
}

export function updateShip(ship, input, dt) {
  let turn = 0;
  if (input.left) turn -= 1;
  if (input.right) turn += 1;
  if (turn !== 0) {
    ship.angle += turn * SHIP.turnSpeed * dt;
  } else if (input.mouseAngle !== null) {
    const delta = angleDelta(ship.angle, input.mouseAngle);
    const step = Math.max(-SHIP.mouseTurnSpeed * dt, Math.min(SHIP.mouseTurnSpeed * dt, delta));
    ship.angle += step;
  }
  // Bank into the turn so the motion reads at a glance.
  const targetBank = turn !== 0 ? turn * 0.35 : 0;
  ship.bank += (targetBank - ship.bank) * Math.min(1, dt * 10);
  ship.fireTimer -= dt;
}

/** The nearest active meteor inside the ship's firing range, or null. */
export function nearestMeteor(ship, meteors) {
  const pos = shipPosition(ship);
  let best = null;
  let bestDistance = SHIP.range;
  for (const meteor of meteors) {
    if (!meteor.active) continue;
    const distance = Math.hypot(meteor.x - pos.x, meteor.y - pos.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = meteor;
    }
  }
  return best;
}
