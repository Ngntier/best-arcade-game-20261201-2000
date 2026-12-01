// NOVA ORBIT — entry point. Boots the canvas, wires input, and runs the
// fixed-step loop: the world advances in 1/60 s ticks so the game plays the
// same on any display, and the renderer paints the current state every
// animation frame. With ?shot=cover|action|title|over in the URL the game
// stages a screenshot scene instead (real simulation, autopilot) and sets
// window.__shotReady once the frame is painted.

import { FIELD } from './config.js';
import { makeWorld, resetWorld, startGame, stepWorld, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { drawFrame } from './render.js';
import { makeInput, bindInput } from './input.js';
import { stageShot, STEP } from './shots.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 7;

const world = makeWorld(seed);
const input = makeInput();
// A read-only handle for automated play-tests (never used by the game).
window.__novaWorld = world;
let paused = false;
let accumulator = 0;
let lastTime = performance.now();

/** Size the canvas to the window while keeping the game's 1280x800 field. */
function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.floor(FIELD.width * scale * window.devicePixelRatio);
  canvas.height = Math.floor(FIELD.height * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function announce() {
  if (!status) return;
  if (world.screen === SCREEN_TITLE) status.textContent = 'Nova Orbit. Press Enter to play.';
  else if (world.screen === SCREEN_OVER) status.textContent = `Game over. Final score ${world.score}. Press R to play again.`;
  else status.textContent = `Score ${world.score}, wave ${world.wave}, ${world.lives} star lives left.`;
}

/** Enter / click / R: start from the title, restart from game over. */
function onAction() {
  unlockAudio();
  if (world.screen === SCREEN_TITLE) {
    startGame(world);
    announce();
  } else if (world.screen === SCREEN_OVER) {
    resetWorld(world, (Math.random() * 1e9) | 0);
    startGame(world);
    announce();
  }
}

function onPause() {
  if (world.screen !== SCREEN_PLAY) return;
  paused = !paused;
  announce();
}

bindInput(canvas, input, onAction, onPause);

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!paused && world.screen === SCREEN_PLAY) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, input, STEP);
      accumulator -= STEP;
    }
  } else if (world.screen === SCREEN_TITLE || world.screen === SCREEN_OVER) {
    // The title and game-over screens still animate (star pulse, blinking).
    world.time += elapsed;
  }
  drawFrame(ctx, world);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene, paint it twice, then signal readiness.
  const staged = stageShot(shotName, world, seed);
  world.screen = staged.screen;
  drawFrame(ctx, world);
  drawFrame(ctx, world);
  announce();
  window.__shotReady = true;
} else {
  announce();
  requestAnimationFrame(frame);
}
