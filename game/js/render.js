// render.js — everything the eye sees: the tidal causeway at dusk, the two
// fighters drawn as distinct silhouettes, hit sparks, and the HUD.
// All art is procedural canvas drawing; no images are loaded.

import { ARENA } from './fighters.js';

const W = 1280;
const H = 720;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function lerp(a, b, t) { return a + (b - a) * t; }

// --- the stage ---------------------------------------------------------------

function drawStage(ctx, t, match) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 520);
  sky.addColorStop(0, '#1b1440');
  sky.addColorStop(0.45, '#5b2a63');
  sky.addColorStop(0.75, '#c65a4a');
  sky.addColorStop(1, '#f2a35e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 560);

  // Low sun, half-sunk into the sea.
  const sunX = 640, sunY = 470;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  glow.addColorStop(0.4, 'rgba(255, 150, 90, 0.35)');
  glow.addColorStop(1, 'rgba(255, 150, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();

  // Distant pillars and rocks.
  ctx.fillStyle = '#3a2350';
  const pillars = [[120, 300, 26, 190], [210, 340, 18, 150], [1030, 320, 22, 170], [1130, 350, 30, 140]];
  for (const [x, y, w, h] of pillars) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#2c1a42';
  ctx.beginPath(); ctx.ellipse(180, 500, 130, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1100, 505, 150, 24, 0, 0, Math.PI * 2); ctx.fill();

  // The sea: layered bands with travelling wave lines.
  const sea = ctx.createLinearGradient(0, 470, 0, 620);
  sea.addColorStop(0, '#e8835a');
  sea.addColorStop(0.35, '#7a4a7d');
  sea.addColorStop(1, '#2a2a5e');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 470, W, 150);
  ctx.strokeStyle = 'rgba(255, 210, 150, 0.5)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const y = 492 + row * 30;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = y + Math.sin(x * 0.02 + t * 0.03 + row * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Sun glitter on the water.
  ctx.fillStyle = 'rgba(255, 220, 140, 0.35)';
  for (let i = 0; i < 14; i++) {
    const x = 640 + Math.sin(t * 0.02 + i * 2.3) * 90 + (i - 7) * 12;
    const y = 486 + i * 9;
    ctx.fillRect(x, y, 26 + (i % 3) * 8, 2.5);
  }

  // Gulls.
  ctx.strokeStyle = 'rgba(20, 12, 40, 0.8)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const gx = ((t * 0.35 + i * 420) % 1500) - 110;
    const gy = 120 + i * 46 + Math.sin(t * 0.05 + i) * 8;
    const flap = Math.sin(t * 0.25 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(gx - 12, gy + flap); ctx.quadraticCurveTo(gx, gy - 6, gx, gy);
    ctx.quadraticCurveTo(gx, gy - 6, gx + 12, gy + flap);
    ctx.stroke();
  }

  // The causeway: wet stones the fighters stand on.
  const stone = ctx.createLinearGradient(0, ARENA.floorY, 0, H);
  stone.addColorStop(0, '#6b5a48');
  stone.addColorStop(0.25, '#4a3f33');
  stone.addColorStop(1, '#241d18');
  ctx.fillStyle = stone;
  ctx.fillRect(0, ARENA.floorY, W, H - ARENA.floorY);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const y = ARENA.floorY + 8 + row * 34;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    for (let x = (row % 2) * 90; x < W; x += 180) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke();
    }
  }
  // Wet sheen and tide foam at the edges.
  ctx.fillStyle = 'rgba(255, 190, 130, 0.10)';
  ctx.fillRect(0, ARENA.floorY, W, 10);
  ctx.fillStyle = 'rgba(220, 240, 255, 0.5)';
  for (let i = 0; i < 26; i++) {
    const fx = (i * 53 + Math.sin(t * 0.04 + i) * 8) % W;
    ctx.fillRect(fx, ARENA.floorY + 2 + (i % 3), 14, 2);
  }
}

// --- the fighters --------------------------------------------------------------

function drawFighter(ctx, f, t, match) {
  const c = f.def.colors;
  const s = f.def.scale;
  const dir = f.facing;
  const crouch = f.crouching || f.state === 'crouch';
  const flash = f.flashT > 0;

  ctx.save();
  ctx.translate(f.x, f.y);
  if (f.state === 'ko') {
    // Flat on the stones.
    ctx.rotate(dir * Math.PI / 2 * 0.94);
    ctx.translate(0, -6);
  } else if (f.state === 'hit') {
    ctx.rotate(dir * -0.16);
  } else if (f.state === 'win') {
    ctx.translate(0, Math.sin(t * 0.12) * -3);
  }

  // Shadow.
  if (f.state !== 'ko') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 46 * s, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const hipY = -78 * s * (crouch ? 0.72 : 1);
  const shoulderY = -128 * s * (crouch ? 0.8 : 1);
  const headY = -152 * s * (crouch ? 0.82 : 1);
  const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 2 : 0;
  const lean = f.state === 'walk' ? dir * 0.08
    : f.state === 'attack' && f.attack ? dir * 0.12 : 0;

  // Attack pose: how far the striking limb is extended.
  let ext = 0;       // 0 tucked, 1 fully out
  let strikeKind = null;
  if (f.state === 'attack' && f.attack) {
    const m = f.attack.move;
    strikeKind = m.name;
    const p = f.attack.t;
    if (p < m.startup) ext = 0.15 + 0.5 * (p / m.startup);
    else if (p < m.startup + m.active) ext = 1;
    else ext = Math.max(0.1, 1 - (p - m.startup - m.active) / m.recovery);
  }

  ctx.rotate(lean);

  // Legs.
  ctx.strokeStyle = c.cloth;
  ctx.lineWidth = 13 * s;
  ctx.lineCap = 'round';
  const step = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
  const spread = crouch ? 20 : 12;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(-spread + step, -4);
  ctx.moveTo(0, hipY);
  ctx.lineTo(spread - step, -4);
  ctx.stroke();
  // Feet.
  ctx.fillStyle = c.accent;
  ctx.beginPath(); ctx.ellipse(-spread + step, -4, 10 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(spread - step, -4, 10 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();

  // Torso: broad for Brine, slim for Cinder.
  const torsoW = f.defId === 'brine' ? 52 : 38;
  ctx.fillStyle = flash ? '#ffffff' : c.cloth;
  rr(ctx, -torsoW / 2 * s, shoulderY + bob, torsoW * s, hipY - shoulderY, 12 * s);
  ctx.fill();
  // Trim sash.
  ctx.fillStyle = flash ? '#ffffff' : c.trim;
  ctx.fillRect(-torsoW / 2 * s, shoulderY + bob + 26 * s, torsoW * s, 5 * s);
  // Brine's shell pauldron, Cinder's ember sash.
  if (f.defId === 'brine') {
    ctx.fillStyle = flash ? '#ffffff' : c.trim;
    ctx.beginPath(); ctx.arc(dir * 18 * s, shoulderY + bob + 8 * s, 12 * s, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(-dir * 10 * s, shoulderY + bob + 30 * s);
    ctx.quadraticCurveTo(-dir * 34 * s, shoulderY + bob + 44 * s + Math.sin(t * 0.2) * 6, -dir * 44 * s, shoulderY + bob + 26 * s);
    ctx.stroke();
  }

  // Back arm.
  ctx.strokeStyle = flash ? '#ffffff' : c.skin;
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.moveTo(-dir * 8 * s, shoulderY + bob + 12 * s);
  ctx.lineTo(-dir * 26 * s, hipY + 26 * s);
  ctx.stroke();

  // Front arm + weapon, extended by the attack.
  const armBaseX = dir * 10 * s;
  const armBaseY = shoulderY + bob + 12 * s;
  const reach = strikeKind ? (f.def.reach[strikeKind] || 60) * ext : 0;
  const armLen = 34 * s + reach * 0.85;
  let armAngle = 0;
  if (strikeKind === 'uppercut') armAngle = -1.15;
  else if (strikeKind === 'sweep') armAngle = 0.55;
  else if (strikeKind === 'heavy') armAngle = -0.08;
  else if (strikeKind === 'jab') armAngle = -0.05;
  else if (strikeKind === 'special') armAngle = -0.25;
  if (f.state === 'block' || f.blocking) armAngle = 0.5;
  const handX = armBaseX + dir * Math.cos(armAngle) * armLen;
  const handY = armBaseY + Math.sin(armAngle) * armLen;
  ctx.beginPath();
  ctx.moveTo(armBaseX, armBaseY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Weapon in hand.
  if (f.defId === 'brine') drawTrident(ctx, handX, handY, dir, armAngle, ext, strikeKind, c, flash);
  else drawEmberFist(ctx, handX, handY, dir, armAngle, ext, strikeKind, c, flash, t);

  // Head.
  const hx = dir * 4 * s;
  const hy = headY + bob;
  ctx.fillStyle = flash ? '#ffffff' : c.skin;
  ctx.beginPath(); ctx.arc(hx, hy, 15 * s, 0, Math.PI * 2); ctx.fill();
  if (f.defId === 'brine') {
    // Foam-white crest hair + coral headband.
    ctx.fillStyle = flash ? '#ffffff' : c.hair;
    ctx.beginPath(); ctx.arc(hx - dir * 3 * s, hy - 10 * s, 11 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(hx - 15 * s, hy - 8 * s, 30 * s, 4 * s);
  } else {
    // Flame hair.
    ctx.fillStyle = flash ? '#ffffff' : c.hair;
    ctx.beginPath();
    ctx.moveTo(hx - 14 * s, hy - 2 * s);
    ctx.quadraticCurveTo(hx - 18 * s, hy - 30 * s, hx - 4 * s, hy - 22 * s);
    ctx.quadraticCurveTo(hx + 2 * s, hy - 34 * s, hx + 8 * s, hy - 20 * s);
    ctx.quadraticCurveTo(hx + 16 * s, hy - 26 * s, hx + 14 * s, hy - 2 * s);
    ctx.closePath(); ctx.fill();
  }
  // Eyes: two determined dots facing the foe.
  ctx.fillStyle = '#14101c';
  ctx.beginPath(); ctx.arc(hx + dir * 6 * s, hy - 2 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill();

  // Block shimmer.
  if ((f.state === 'block' || f.blocking) && f.state !== 'attack') {
    ctx.strokeStyle = 'rgba(160, 220, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(dir * 34 * s, shoulderY + bob - 10 * s, 34 * s, -1.2, 1.2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTrident(ctx, hx, hy, dir, armAngle, ext, strikeKind, c, flash) {
  const len = 150;
  const ang = strikeKind === 'sweep' ? armAngle + 0.9 : armAngle - 0.15;
  const tx = hx + dir * Math.cos(ang) * len * 0.6;
  const ty = hy + Math.sin(ang) * len * 0.6;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(dir > 0 ? ang : Math.PI - ang);
  ctx.strokeStyle = flash ? '#ffffff' : '#c8b28a';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-len * 0.35, 0); ctx.lineTo(len * 0.65, 0); ctx.stroke();
  // Three prongs.
  ctx.strokeStyle = flash ? '#ffffff' : c.trim;
  ctx.lineWidth = 4;
  for (const off of [-9, 0, 9]) {
    ctx.beginPath(); ctx.moveTo(len * 0.65, 0); ctx.lineTo(len * 0.85, off); ctx.stroke();
  }
  ctx.restore();
  void tx; void ty;
}

function drawEmberFist(ctx, hx, hy, dir, armAngle, ext, strikeKind, c, flash, t) {
  if (strikeKind === 'special' || ext > 0.6) {
    // A burst of embers around the fist while striking.
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      ctx.fillStyle = i % 2 ? '#ff8a3d' : '#ffc46b';
      ctx.beginPath();
      ctx.arc(hx + Math.cos(a) * 12, hy + Math.sin(a) * 12, 3 + Math.random() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = flash ? '#ffffff' : c.accent;
  ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
}

// --- projectiles & particles ---------------------------------------------------

function drawProjectiles(ctx, match) {
  for (const pr of match.projectiles) {
    if (pr.kind === 'wave') {
      ctx.fillStyle = '#4db8d8';
      ctx.beginPath();
      ctx.moveTo(pr.x - pr.w / 2, pr.y + pr.h / 2);
      ctx.quadraticCurveTo(pr.x, pr.y - pr.h / 2 - 26, pr.x + pr.w / 2, pr.y + pr.h / 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#bfefff';
      ctx.beginPath();
      ctx.moveTo(pr.x - pr.w / 2, pr.y + pr.h / 2 - 8);
      ctx.quadraticCurveTo(pr.x, pr.y - pr.h / 2 - 10, pr.x + pr.w / 2, pr.y + pr.h / 2 - 8);
      ctx.closePath(); ctx.fill();
    } else {
      // Ember dash trail.
      ctx.fillStyle = 'rgba(255, 122, 40, 0.75)';
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.w / 2, pr.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc46b';
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.w / 4, pr.h / 4, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawParticles(ctx, match) {
  for (const p of match.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'spark') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 0.4);
      ctx.fillRect(-p.size, -1, p.size * 2, 2);
      ctx.fillRect(-1, -p.size, 2, p.size * 2);
      ctx.restore();
    } else if (p.kind === 'drop') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// --- HUD ----------------------------------------------------------------------

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(8, 8, 18, 0.75)';
  rr(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, (w - 6) * frac);
  if (flip) rr(ctx, x + w - 3 - fw, y + 3, fw, h - 6, 3);
  else rr(ctx, x + 3, y + 3, fw, h - 6, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 5); ctx.stroke();
}

function drawHud(ctx, p1, p2, match) {
  ctx.textBaseline = 'alphabetic';
  // Health bars.
  healthBar(ctx, 36, 26, 500, 26, p1.hp / 100, '#3fd2c0', false);
  healthBar(ctx, 744, 26, 500, 26, p2.hp / 100, '#ff8a3d', true);
  // Names + titles.
  ctx.fillStyle = '#eaf6f2';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BRINE', 40, 76);
  ctx.textAlign = 'right';
  ctx.fillText('CINDER', 1240, 76);
  ctx.fillStyle = '#b9c4d8';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('the Tide-Caller  ·  P1', 40, 94);
  ctx.textAlign = 'right';
  ctx.fillText('P2  ·  the Ember Dancer', 1240, 94);

  // Timer.
  ctx.fillStyle = 'rgba(8, 8, 18, 0.75)';
  ctx.beginPath(); ctx.arc(640, 44, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(640, 44, 30, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, match.timer)), 640, 54);

  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffd24a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(52 + i * 26, 112, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffd24a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1228 - i * 26, 112, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#b9c4d8';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`ROUND ${match.round}`, 92, 117);
  ctx.textAlign = 'right';
  ctx.fillText('FIRST TO 2', 1188, 117);

  // Special meters, bottom corners.
  meterBar(ctx, 36, 668, 380, 16, p1.meter / 100, '#3fd2c0', 'P1 SPECIAL — H');
  meterBar(ctx, 864, 668, 380, 16, p2.meter / 100, '#ff8a3d', 'P2 SPECIAL — /');
}

function meterBar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(8, 8, 18, 0.7)';
  rr(ctx, x, y, w, h, 4); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = frac >= 1 ? '#ffd24a' : color;
    rr(ctx, x + 2, y + 2, Math.max(0, (w - 4) * frac), h - 4, 3); ctx.fill();
  }
  ctx.fillStyle = '#dfe6f2';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 2, y - 6);
  if (frac >= 0.5) {
    ctx.fillStyle = '#ffd24a';
    ctx.textAlign = 'right';
    ctx.fillText('READY', x + w, y - 6);
  }
}

// --- banners & screens -----------------------------------------------------------

function banner(ctx, big, small, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.font = 'bold 92px "Trebuchet MS", sans-serif';
  ctx.fillText(big, 640, 330);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
  ctx.fillText(small, 640, 380);
  ctx.restore();
}

function drawTitle(ctx, t, cpuOn) {
  ctx.fillStyle = 'rgba(10, 8, 30, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 84px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 24;
  ctx.fillText('TIDE & EMBER', 640, 200);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf6f2';
  ctx.font = '26px "Trebuchet MS", sans-serif';
  ctx.fillText('BRINE, the Tide-Caller  vs  CINDER, the Ember Dancer', 640, 248);
  ctx.fillStyle = '#b9c4d8';
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillText('A duel on the tidal causeway at dusk. Best of 3 rounds — first to 2 takes the tide.', 640, 290);
  const blink = Math.sin(t * 0.08) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText('PRESS ENTER — 2 PLAYERS', 640, 380);
  }
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillText('P1  A/D move · W jump · S block · F jab · G heavy · H special · S+G sweep · W+G uppercut', 640, 440);
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ block · , jab · . heavy · / special · ↓+. sweep · ↑+. uppercut', 640, 468);
  ctx.fillText('Build meter by hitting and blocking — at half meter your special is READY.', 640, 496);
  ctx.fillText(`Press C to toggle CPU opponent for P2  (currently ${cpuOn ? 'ON' : 'OFF'})   ·   M mute`, 640, 540);
  ctx.fillStyle = '#7d86a3';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText('An original game. No network, no files beyond this folder.', 640, 590);
}

function drawMatchEnd(ctx, match, t) {
  const w = match.matchWinner;
  ctx.fillStyle = 'rgba(10, 8, 30, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = w.defId === 'brine' ? '#3fd2c0' : '#ff8a3d';
  ctx.font = 'bold 80px "Trebuchet MS", sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 22;
  ctx.fillText(`${w.def.name} WINS`, 640, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f2ead8';
  ctx.font = '26px "Trebuchet MS", sans-serif';
  ctx.fillText(`${w.def.title} takes the causeway.`, 640, 350);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  if (Math.sin(t * 0.08) > -0.2) ctx.fillText('PRESS R FOR A REMATCH', 640, 420);
}

// --- main render entry -----------------------------------------------------------

export function render(ctx, game, t) {
  const { match, p1, p2, phase, cpuOn } = game;
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, t, match);
  // Fighters: the one further back draws first.
  const order = p1.y === p2.y ? (p1.x < p2.x ? [p1, p2] : [p2, p1]) : (p1.y < p2.y ? [p1, p2] : [p2, p1]);
  for (const f of order) drawFighter(ctx, f, t, match);
  drawProjectiles(ctx, match);
  drawParticles(ctx, match);

  // Floating combat text.
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  for (const a of match.announcements) {
    ctx.globalAlpha = Math.max(0, a.life / a.maxLife);
    ctx.fillStyle = a.color;
    ctx.fillText(a.text, a.x, a.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHud(ctx, p1, p2, match);

  if (phase === 'title') drawTitle(ctx, t, cpuOn);
  else if (match.phase === 'intro') {
    if (match.phaseT < 45) banner(ctx, `ROUND ${match.round}`, `${p1.def.name}  vs  ${p2.def.name}`, '#f2ead8');
    else banner(ctx, 'FIGHT!', '', '#ffd24a');
  } else if (match.phase === 'roundEnd') {
    banner(ctx, match.roundEndReason, `${match.winner.def.name} takes round ${match.round}`, match.winner.defId === 'brine' ? '#3fd2c0' : '#ff8a3d');
  } else if (match.phase === 'matchEnd') {
    drawMatchEnd(ctx, match, t);
  }
}
