// Everything the player sees, drawn on one canvas: the starfield, the
// pulsing star, the orbit ring, the ship, the meteors, the bolts, the
// particles — and the HUD (score across the top, star lives in the top-left
// corner, wave in the top-right) and the title and game-over screens. The
// HUD is drawn on the canvas itself so every screenshot carries it.

import { FIELD, SHIP, BOLT, METEOR } from './config.js';
import { shipPosition } from './ship.js';
import { COLOURS } from './meteors.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';

// A fixed starfield, laid out once so the background never shimmers.
const STARS = [];
{
  let seed = 987654321;
  const next = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 150; i += 1) {
    STARS.push({
      x: next() * FIELD.width,
      y: next() * FIELD.height,
      size: next() * 1.8 + 0.6,
      twinkle: next() * Math.PI * 2,
    });
  }
}

function drawStarfield(ctx, time) {
  ctx.fillStyle = '#070a18';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // A faint violet nebula glow, upper left, for depth.
  const nebula = ctx.createRadialGradient(240, 150, 20, 240, 150, 420);
  nebula.addColorStop(0, 'rgba(88, 60, 180, 0.20)');
  nebula.addColorStop(1, 'rgba(88, 60, 180, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  for (const star of STARS) {
    const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + star.twinkle));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#cdd8ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world) {
  const pulse = 1 + Math.sin(world.time * 2.2) * 0.04;
  const radius = FIELD.starRadius * pulse;
  const flash = world.starFlash > 0 ? Math.min(1, world.starFlash * 2.4) : 0;
  // Glow.
  const glow = ctx.createRadialGradient(FIELD.centreX, FIELD.centreY, radius * 0.4, FIELD.centreX, FIELD.centreY, radius * 3.2);
  glow.addColorStop(0, flash > 0 ? 'rgba(255, 90, 60, 0.55)' : 'rgba(255, 190, 60, 0.45)');
  glow.addColorStop(1, 'rgba(255, 190, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(FIELD.centreX, FIELD.centreY, radius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Body: hot white core to amber rim.
  const body = ctx.createRadialGradient(
    FIELD.centreX - radius * 0.25, FIELD.centreY - radius * 0.25, radius * 0.1,
    FIELD.centreX, FIELD.centreY, radius,
  );
  body.addColorStop(0, '#fff8d6');
  body.addColorStop(0.55, '#ffd23e');
  body.addColorStop(1, flash > 0 ? '#ff5a3c' : '#ff8c1a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(FIELD.centreX, FIELD.centreY, radius, 0, Math.PI * 2);
  ctx.fill();
  // Four flare spikes, so the star reads as a star, not a ball.
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.85)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    const angle = (Math.PI / 4) * (1 + 2 * i) + Math.sin(world.time * 0.9) * 0.08;
    ctx.beginPath();
    ctx.moveTo(FIELD.centreX + Math.cos(angle) * radius * 1.15, FIELD.centreY + Math.sin(angle) * radius * 1.15);
    ctx.lineTo(FIELD.centreX + Math.cos(angle) * radius * 1.75, FIELD.centreY + Math.sin(angle) * radius * 1.75);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DEFEND THE STAR', FIELD.centreX, FIELD.centreY + radius + 26);
}

function drawOrbitRing(ctx) {
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.arc(FIELD.centreX, FIELD.centreY, FIELD.orbitRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawShip(ctx, world) {
  const pos = shipPosition(world.ship);
  const angle = world.ship.angle;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  // The ship points along the ring, nose forward, banking into its turn.
  ctx.rotate(angle + Math.PI / 2 + world.ship.bank);
  // Engine glow.
  ctx.fillStyle = 'rgba(80, 220, 255, 0.5)';
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.lineTo(0, 20 + Math.sin(world.time * 18) * 3);
  ctx.lineTo(6, 12);
  ctx.closePath();
  ctx.fill();
  // Hull: a bright cyan dart with a white cockpit.
  ctx.fillStyle = '#19c8ff';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(12, 12);
  ctx.lineTo(0, 6);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Range ring, faint, so the player can feel where shots reach.
  ctx.strokeStyle = 'rgba(25, 200, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, SHIP.range, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMeteor(ctx, meteor) {
  ctx.save();
  ctx.translate(meteor.x, meteor.y);
  ctx.rotate(meteor.angle);
  const colour = COLOURS[meteor.kind];
  // Hot rim: the nearest threat glows hardest.
  ctx.shadowColor = colour;
  ctx.shadowBlur = 16;
  ctx.fillStyle = meteor.flash > 0 ? '#ffffff' : colour;
  // A jagged rock: eight points, alternating radii, so no two look alike.
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const radius = meteor.radius * (i % 2 === 0 ? 1 : 0.72);
    if (i === 0) ctx.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    else ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Crater dots.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.arc(-meteor.radius * 0.3, -meteor.radius * 0.2, meteor.radius * 0.22, 0, Math.PI * 2);
  ctx.arc(meteor.radius * 0.35, meteor.radius * 0.3, meteor.radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
  // Armoured rocks wear a bright ring: two hits to break.
  if (meteor.armoured && meteor.hits > 1) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, meteor.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Danger marker: a rock inside the close-save zone gets a red ring.
  const distance = Math.hypot(meteor.x - FIELD.centreX, meteor.y - FIELD.centreY);
  if (distance < METEOR.closeSaveDistance) {
    ctx.strokeStyle = 'rgba(255, 46, 99, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(meteor.x, meteor.y, meteor.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBolts(ctx, world) {
  for (const bolt of world.bolts) {
    ctx.strokeStyle = '#8ef1ff';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bolt.x - bolt.vx * 0.02, bolt.y - bolt.vy * 0.02);
    ctx.lineTo(bolt.x, bolt.y);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, BOLT.radius * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
}

function drawPopups(ctx, world) {
  ctx.textAlign = 'center';
  ctx.font = '700 20px system-ui, sans-serif';
  for (const popup of world.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life / 0.5));
    ctx.fillStyle = popup.colour;
    ctx.fillText(popup.text, popup.x, popup.y);
  }
  ctx.globalAlpha = 1;
}

/** Score across the top, star lives top-left, wave top-right. */
function drawHud(ctx, world) {
  // Score, big and centred at the top.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('SCORE', FIELD.width / 2, 34);
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(String(world.score), FIELD.width / 2, 76);
  // Combo, just under the score when a streak is alive.
  if (world.combo >= 2) {
    const multiplier = Math.min(1 + world.combo * 0.1, 3).toFixed(1);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(`COMBO x${multiplier}  (${world.combo} in a row)`, FIELD.width / 2, 102);
  }
  // Lives: three star pips in the top-left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('STAR', 28, 34);
  for (let i = 0; i < 3; i += 1) {
    const x = 34 + i * 34;
    const y = 56;
    ctx.fillStyle = i < world.lives ? '#ffd23e' : 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    // Five-point star pip.
    for (let p = 0; p < 10; p += 1) {
      const angle = (p / 10) * Math.PI * 2 - Math.PI / 2;
      const radius = p % 2 === 0 ? 12 : 5;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Wave number, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('WAVE', FIELD.width - 28, 34);
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText(String(world.wave), FIELD.width - 28, 76);
  // Controls reminder along the bottom, small and dim.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('← → or mouse to steer  ·  your ship fires on its own  ·  kills near the star pay TRIPLE  ·  P pauses', FIELD.width / 2, FIELD.height - 18);
}

function drawWaveBanner(ctx, world) {
  if (world.betweenTimer > 0 && world.screen === SCREEN_PLAY) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7, 10, 24, 0.55)';
    ctx.fillRect(0, FIELD.height / 2 - 62, FIELD.width, 108);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.fillText(`WAVE ${world.wave + 1}`, FIELD.width / 2, FIELD.height / 2 + 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Get ready — the rocks are coming faster', FIELD.width / 2, FIELD.height / 2 + 40);
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(7, 10, 24, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText('NOVA ORBIT', FIELD.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('Meteors are falling on your star. Steer the orbiter,', FIELD.width / 2, 320);
  ctx.fillText('let it blast them — and never let one through.', FIELD.width / 2, 354);
  ctx.fillStyle = '#8ef1ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('← → or MOUSE to steer   ·   ship fires on its own', FIELD.width / 2, 420);
  ctx.fillText('Kills close to the star pay TRIPLE   ·   3 star hits ends the run', FIELD.width / 2, 450);
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY', FIELD.width / 2, 540);
  }
  if (world.best > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`Best score this session: ${world.best}`, FIELD.width / 2, 590);
  }
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(7, 10, 24, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff2e63';
  ctx.font = '800 72px system-ui, sans-serif';
  ctx.fillText('GAME OVER', FIELD.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(world.deathNote, FIELD.width / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', FIELD.width / 2, 380);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText(String(world.score), FIELD.width / 2, 470);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`Wave reached: ${world.wave}    ·    Meteors blasted: ${world.kills}`, FIELD.width / 2, 530);
  if (world.score >= world.best && world.score > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('★ NEW BEST SCORE ★', FIELD.width / 2, 575);
  }
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', FIELD.width / 2, 640);
  }
}

/** Draw the whole frame for `world` onto `ctx` (already scaled to FIELD). */
export function drawFrame(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    const magnitude = world.shake * 22;
    ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
  }
  drawStarfield(ctx, world.time);
  drawOrbitRing(ctx);
  drawStar(ctx, world);
  drawShip(ctx, world);
  for (const meteor of world.meteors) drawMeteor(ctx, meteor);
  drawBolts(ctx, world);
  drawParticles(ctx, world);
  drawPopups(ctx, world);
  if (world.screen === SCREEN_PLAY) {
    drawHud(ctx, world);
    drawWaveBanner(ctx, world);
  }
  if (world.screen === SCREEN_TITLE) {
    drawHud(ctx, world);
    drawTitle(ctx, world);
  }
  if (world.screen === SCREEN_OVER) {
    drawHud(ctx, world);
    drawGameOver(ctx, world);
  }
  ctx.restore();
}
