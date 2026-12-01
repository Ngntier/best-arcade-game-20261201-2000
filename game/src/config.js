// NOVA ORBIT — one-screen arcade game.
// You steer a small orbiter around a living star. Meteors rain in from the
// dark and fly at the star: your ship auto-fires at the nearest one, so the
// whole game is positioning — be where the next rock is going to be. A kill
// close to the star pays triple (a "close save"), and kills in a row build a
// combo. Three star hits and the light goes out.
// All tuning for the game lives here; nothing else hard-codes a number that
// changes how the game feels.

export const FIELD = {
  width: 1280,
  height: 800,
  // The star sits dead centre; everything orbits or falls toward it.
  centreX: 640,
  centreY: 400,
  starRadius: 46,
  // The ship's orbit ring.
  orbitRadius: 205,
};

export const SHIP = {
  radius: 15,
  // How fast the ship travels around the ring with the arrow keys.
  turnSpeed: 3.1,
  // How fast it swings toward the mouse's angle.
  mouseTurnSpeed: 5.2,
  // Seconds between auto-fire shots.
  fireInterval: 0.21,
  // How far a shot can reach before it fizzles.
  range: 620,
};

export const BOLT = {
  speed: 760,
  radius: 5,
};

export const METEOR = {
  // Spawn just outside the visible field so nothing pops in.
  spawnMargin: 60,
  // Base speed range; waves add to both ends.
  speedMin: 62,
  speedMax: 108,
  speedPerWave: 9,
  // Radius by size class.
  smallRadius: 13,
  mediumRadius: 20,
  largeRadius: 29,
  // Armoured meteors (two hits) first appear on this wave.
  armourWave: 3,
  // Splitters (break into two small ones) first appear on this wave.
  splitterWave: 4,
  // A kill inside this distance of the star is a close save: triple points.
  closeSaveDistance: 300,
};

export const WAVES = {
  // Meteors in wave N: 5 + 3 per wave, capped so the screen stays readable.
  countFor: (wave) => Math.min(5 + wave * 3, 34),
  // Seconds between spawns inside a wave; tightens as waves climb.
  spawnIntervalFor: (wave) => Math.max(1.15 - wave * 0.09, 0.42),
  // Pause with the "WAVE N" banner between waves.
  betweenSeconds: 2.6,
};

export const SCORE = {
  small: 15,
  medium: 10,
  large: 25,
  closeSaveMultiplier: 3,
  // Each kill in a row without a star hit adds 10% (capped at x3 total).
  comboStep: 0.1,
  comboCap: 3,
};

export const GAME = {
  lives: 3,
  // A star hit shakes the screen this long and flashes the star.
  hitShakeSeconds: 0.45,
  hitFlashSeconds: 0.6,
  // Floating score popups live this long.
  popupSeconds: 1.1,
};
