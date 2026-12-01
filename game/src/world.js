// The world: everything that changes while the game runs. One state object
// holds the screen (title / play / game over), the wave, the score, the
// combo, the ship, the meteors, the bolts and the particles. `step` moves it
// one fixed tick; it never touches the canvas — render.js draws this state.

import { FIELD, SHIP, BOLT, METEOR, WAVES, SCORE, GAME } from './config.js';
import { makeRng } from './rng.js';
import { makeMeteor, updateMeteors, distanceToStar, KIND_SMALL } from './meteors.js';
import { makeShip, updateShip, shipPosition, nearestMeteor } from './ship.js';
import { sfx } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;

export function makeWorld(seed = 20261202) {
  return {
    rng: makeRng(seed),
    screen: SCREEN_TITLE,
    score: 0,
    best: 0,
    wave: 1,
    lives: GAME.lives,
    combo: 0,
    // Meteors still to spawn in this wave, and the spawn clock.
    toSpawn: 0,
    spawnTimer: 0,
    // Seconds until the next wave starts (banner time between waves).
    betweenTimer: 0,
    waveAnnounced: false,
    ship: makeShip(),
    // The ship's cannon. Staging can switch it off for the game-over scene.
    autoFire: true,
    meteors: [],
    bolts: [],
    particles: [],
    popups: [],
    shake: 0,
    starFlash: 0,
    time: 0,
    kills: 0,
    // One-line reason shown on the game-over screen.
    deathNote: '',
  };
}

export function resetWorld(world, seed = 20261202) {
  const fresh = makeWorld(seed);
  fresh.best = world.best;
  Object.assign(world, fresh);
  world.screen = SCREEN_TITLE;
}

export function startGame(world) {
  world.screen = SCREEN_PLAY;
  world.score = 0;
  world.wave = 1;
  world.lives = GAME.lives;
  world.combo = 0;
  world.kills = 0;
  world.meteors = [];
  world.bolts = [];
  world.particles = [];
  world.popups = [];
  world.toSpawn = WAVES.countFor(1);
  world.spawnTimer = 0.4;
  world.betweenTimer = 0;
  world.waveAnnounced = true;
  world.ship = makeShip();
  world.time = 0;
}

function spawnBurst(world, particleCount, x, y, colour, speed) {
  for (let i = 0; i < particleCount; i += 1) {
    const angle = world.rng.range(0, Math.PI * 2);
    const velocity = world.rng.range(speed * 0.3, speed);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: world.rng.range(0.35, 0.8),
      maxLife: 0.8,
      colour,
      size: world.rng.range(2, 5),
    });
  }
}

function addPopup(world, x, y, text, colour) {
  world.popups.push({ x, y, text, colour, life: GAME.popupSeconds });
}

/** Points for a kill: base by size, tripled on a close save, grown by combo. */
function pointsFor(world, meteor) {
  const base = SCORE[meteor.kind] ?? SCORE.medium;
  const close = distanceToStar(meteor) <= METEOR.closeSaveDistance;
  const comboMultiplier = Math.min(1 + world.combo * SCORE.comboStep, SCORE.comboCap);
  return {
    points: Math.round(base * (close ? SCORE.closeSaveMultiplier : 1) * comboMultiplier),
    close,
  };
}

function destroyMeteor(world, meteor, byBolt) {
  meteor.active = false;
  world.kills += 1;
  const { points, close } = pointsFor(world, meteor);
  world.score += points;
  world.combo += 1;
  const colour = close ? '#ffd23e' : '#ffffff';
  addPopup(world, meteor.x, meteor.y - meteor.radius - 8, `+${points}${close ? ' CLOSE SAVE!' : ''}`, colour);
  spawnBurst(world, meteor.kind === KIND_SMALL ? 10 : 18, meteor.x, meteor.y, '#ffb020', 260);
  if (close) sfx.closeSave();
  else sfx.pop(world.combo);
  if (meteor.splitter) {
    for (let i = 0; i < 2; i += 1) {
      const child = makeMeteor(world.rng, world.wave, KIND_SMALL, meteor.x, meteor.y);
      const angle = world.rng.range(0, Math.PI * 2);
      const speed = world.rng.range(90, 150);
      child.vx = Math.cos(angle) * speed;
      child.vy = Math.sin(angle) * speed;
      world.meteors.push(child);
    }
  }
  return byBolt;
}

function starHit(world, meteor) {
  meteor.active = false;
  world.lives -= 1;
  world.combo = 0;
  world.shake = GAME.hitShakeSeconds;
  world.starFlash = GAME.hitFlashSeconds;
  spawnBurst(world, 26, meteor.x, meteor.y, '#ff5a3c', 340);
  sfx.starHit();
  addPopup(world, FIELD.centreX, FIELD.centreY - FIELD.starRadius - 30, 'STAR HIT!', '#ff5a3c');
  if (world.lives <= 0) {
    world.screen = SCREEN_OVER;
    world.best = Math.max(world.best, world.score);
    world.deathNote = `The star took ${GAME.lives} hits on wave ${world.wave}.`;
    sfx.gameOver();
    return EVENT_OVER;
  }
  return EVENT_NONE;
}

/**
 * One fixed tick. `input` is { left, right, mouseAngle }. Returns an event
 * flag (EVENT_OVER when the game just ended). `quiet` skips sound, for the
 * screenshot staging that runs the simulation off-screen.
 */
export function stepWorld(world, input, dt, quiet = false) {
  world.time += dt;
  if (world.shake > 0) world.shake -= dt;
  if (world.starFlash > 0) world.starFlash -= dt;
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 1 - dt * 1.8;
    particle.vy *= 1 - dt * 1.8;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const popup of world.popups) {
    popup.y -= 34 * dt;
    popup.life -= dt;
  }
  world.popups = world.popups.filter((p) => p.life > 0);

  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;

  // Between waves: count down the banner, then open the next wave.
  if (world.betweenTimer > 0) {
    world.betweenTimer -= dt;
    if (world.betweenTimer <= 0) {
      world.wave += 1;
      world.toSpawn = WAVES.countFor(world.wave);
      world.spawnTimer = 0.3;
      world.waveAnnounced = true;
    }
  }

  // Spawn the wave's meteors on a clock.
  if (world.toSpawn > 0) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.meteors.push(makeMeteor(world.rng, world.wave));
      world.toSpawn -= 1;
      world.spawnTimer = WAVES.spawnIntervalFor(world.wave);
    }
  }

  updateShip(world.ship, input, dt);
  updateMeteors(world.meteors, dt);

  // Auto-fire at the nearest meteor in range.
  if (world.autoFire && world.ship.fireTimer <= 0) {
    const target = nearestMeteor(world.ship, world.meteors);
    if (target) {
      const pos = shipPosition(world.ship);
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      const distance = Math.hypot(dx, dy) || 1;
      world.bolts.push({
        x: pos.x,
        y: pos.y,
        vx: (dx / distance) * BOLT.speed,
        vy: (dy / distance) * BOLT.speed,
        life: SHIP.range / BOLT.speed,
      });
      world.ship.fireTimer = SHIP.fireInterval;
      if (!quiet) sfx.shoot();
    }
  }

  // Move bolts and test them against meteors.
  let event = EVENT_NONE;
  for (const bolt of world.bolts) {
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
    for (const meteor of world.meteors) {
      if (!meteor.active) continue;
      const hit = Math.hypot(meteor.x - bolt.x, meteor.y - bolt.y) < meteor.radius + BOLT.radius;
      if (!hit) continue;
      bolt.life = 0;
      meteor.hits -= 1;
      if (meteor.hits > 0) {
        meteor.flash = 0.12;
        break;
      }
      destroyMeteor(world, meteor, true);
      break;
    }
  }
  world.bolts = world.bolts.filter((b) => b.life > 0);
  world.meteors = world.meteors.filter((m) => m.active);

  // Any meteor that reaches the star hurts it.
  for (const meteor of world.meteors) {
    if (!meteor.active) continue;
    if (distanceToStar(meteor) < FIELD.starRadius + meteor.radius * 0.6) {
      event |= starHit(world, meteor);
      if (world.screen !== SCREEN_PLAY) break;
    }
  }
  world.meteors = world.meteors.filter((m) => m.active);

  // The wave is clear when nothing is left to spawn and nothing flies.
  if (world.toSpawn === 0 && world.meteors.length === 0 && world.betweenTimer <= 0 && world.screen === SCREEN_PLAY) {
    world.betweenTimer = WAVES.betweenSeconds;
    world.waveAnnounced = false;
    if (!quiet) sfx.waveClear();
    event |= EVENT_WAVE_CLEAR;
  }
  return event;
}
