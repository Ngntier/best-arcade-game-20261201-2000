// Keyboard and mouse input, reduced to what the world needs: steer left,
// steer right, the angle the mouse points at, and the one-shot actions
// (start, restart, pause). The canvas is scaled to fit the window, so mouse
// coordinates are converted back into the game's own 1280x800 field.

import { FIELD } from './config.js';

export function makeInput() {
  return {
    left: false,
    right: false,
    // The orbit angle the mouse points at, or null when the mouse is idle.
    mouseAngle: null,
    // Set true for one frame when the player presses Enter, R or clicks.
    action: false,
    // Set true for one frame when the player presses P.
    pause: false,
  };
}

function canvasAngle(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const offsetX = (rect.width - FIELD.width * scale) / 2;
  const offsetY = (rect.height - FIELD.height * scale) / 2;
  const x = (clientX - rect.left - offsetX) / scale;
  const y = (clientY - rect.top - offsetY) / scale;
  return Math.atan2(y - FIELD.centreY, x - FIELD.centreX);
}

export function bindInput(canvas, input, onAction, onPause) {
  const keys = new Set();
  const updateHeld = () => {
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
  };
  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    updateHeld();
    if (event.code === 'Enter' || event.code === 'KeyR' || event.code === 'Space') onAction();
    if (event.code === 'KeyP') onPause();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    updateHeld();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    updateHeld();
  });
  canvas.addEventListener('mousemove', (event) => {
    input.mouseAngle = canvasAngle(canvas, event.clientX, event.clientY);
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouseAngle = null;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseAngle = canvasAngle(canvas, event.clientX, event.clientY);
    onAction();
  });
}
