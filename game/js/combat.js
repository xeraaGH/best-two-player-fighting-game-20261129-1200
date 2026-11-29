// combat.js — the fight itself: attacks landing, blocks, meter, knockdowns,
// projectiles, round flow. Pure rules, no drawing, no input.

import { ARENA, bodyBox, moveData } from './fighters.js';

export const ROUND_TIME = 60;      // seconds on the clock
export const ROUNDS_TO_WIN = 2;    // best of 3

export function createMatch() {
  return {
    round: 1,
    timer: ROUND_TIME,
    timerFrames: 0,
    phase: 'intro',        // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    winner: null,          // fighter who won the current round
    matchWinner: null,
    roundEndReason: '',    // 'K.O.' | 'TIME'
    hitstop: 0,            // frozen frames after a hit lands
    shake: 0,              // screen-shake magnitude
    projectiles: [],       // { x, y, vx, owner, damage, kind, life }
    particles: [],         // { x, y, vx, vy, life, maxLife, size, color, kind }
    announcements: [],     // floating combat text
  };
}

export function resetRound(match, p1, p2) {
  p1.x = 430; p2.x = 850;
  p1.y = ARENA.floorY; p2.y = ARENA.floorY;
  p1.vx = 0; p2.vx = 0; p1.vy = 0; p2.vy = 0;
  p1.hp = 100; p2.hp = 100;
  p1.meter = Math.min(p1.meter, 100); p2.meter = Math.min(p2.meter, 100);
  for (const f of [p1, p2]) {
    f.state = 'idle'; f.stateT = 0; f.attack = null;
    f.facing = f === p1 ? 1 : -1;
    f.onGround = true; f.flashT = 0; f.koT = 0;
  }
  match.timer = ROUND_TIME;
  match.timerFrames = 0;
  match.phase = 'intro';
  match.phaseT = 0;
  match.winner = null;
  match.roundEndReason = '';
  match.projectiles = [];
  match.particles = [];
  match.announcements = [];
}

// --- particles & floating text -------------------------------------------

export function spawnSpark(match, x, y, color, n = 14, power = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (0.5 + Math.random()) * power;
    match.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5,
      life: 14 + Math.random() * 10, maxLife: 24,
      size: 2 + Math.random() * 3.5, color, kind: 'spark',
    });
  }
}

export function spawnDust(match, x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    match.particles.push({
      x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 6,
      vx: (Math.random() - 0.5) * 2, vy: -Math.random() * 1.2,
      life: 18 + Math.random() * 10, maxLife: 28,
      size: 3 + Math.random() * 4, color: '#b8a88a', kind: 'dust',
    });
  }
}

export function spawnSplash(match, x, y, color) {
  for (let i = 0; i < 10; i++) {
    match.particles.push({
      x, y, vx: (Math.random() - 0.5) * 6, vy: -2 - Math.random() * 5,
      life: 20 + Math.random() * 12, maxLife: 32,
      size: 2 + Math.random() * 3, color, kind: 'drop',
    });
  }
}

function announce(match, text, x, y, color = '#ffffff') {
  match.announcements.push({ text, x, y, life: 40, maxLife: 40, color });
}

// --- attacks ---------------------------------------------------------------

// Where a move's hitbox sits while it is active, in world space.
export function attackHitbox(attacker, move) {
  const reach = move.reach;
  const front = attacker.x + attacker.facing * (26 * attacker.def.scale + reach / 2);
  const h = move.name === 'sweep' ? 34 : 56;
  const top = move.name === 'uppercut'
    ? attacker.y - 190 * attacker.def.scale
    : attacker.y - 118 * attacker.def.scale;
  return { x: front - reach / 2, y: top, w: reach, h };
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Is the defender holding a block that stops this move?
function isBlocked(defender, attacker, move) {
  if (!defender.blocking || defender.state === 'hit' || defender.state === 'ko') return false;
  if (!defender.onGround) return false;
  // Sweep is low: only a crouching block stops it. Everything else is
  // stopped by any block; uppercuts are high and beat a crouch block.
  if (move.name === 'sweep') return defender.crouching;
  if (move.name === 'uppercut') return !defender.crouching;
  return true;
}

export function startAttack(fighter, moveName) {
  const move = moveData(fighter, moveName);
  fighter.state = 'attack';
  fighter.stateT = 0;
  fighter.attack = { move, t: 0, hasHit: false, launched: false };
  fighter.vx = 0;
}

// Resolve one active attack frame against the opponent.
function resolveAttack(match, attacker, defender) {
  const atk = attacker.attack;
  if (!atk || atk.hasHit) return;
  const move = atk.move;
  const t = atk.t;
  if (t < move.startup || t >= move.startup + move.active) return;
  // Specials spawn their own effect instead of a melee hitbox.
  if (move.name === 'special') {
    if (!atk.launched) {
      atk.launched = true;
      launchSpecial(match, attacker, move);
    }
    return;
  }
  const box = attackHitbox(attacker, move);
  const hurt = bodyBox(defender);
  if (!rectsOverlap(box, hurt)) return;
  atk.hasHit = true;
  applyHit(match, attacker, defender, move, box.x + box.w / 2, box.y + box.h / 2);
}

function applyHit(match, attacker, defender, move, hx, hy, projectile = false) {
  const blocked = isBlocked(defender, attacker, move);
  if (blocked) {
    defender.hp = Math.max(1, defender.hp - move.chip);
    defender.state = 'block';
    defender.stateT = 0;
    defender.stunFrames = move.blockstun;
    defender.attack = null;
    defender.vx = attacker.facing * 2;
    defender.meter = Math.min(100, defender.meter + 5);
    attacker.meter = Math.min(100, attacker.meter + 3);
    match.hitstop = 3;
    spawnSpark(match, hx, hy, '#7fd4ff', 8, 3.5);
    announce(match, 'BLOCK', hx, hy - 46, '#9fe8ff');
    return 'block';
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.state = 'hit';
  defender.stateT = 0;
  defender.stunFrames = move.hitstun;
  defender.attack = null;
  defender.flashT = 6;
  defender.vx = attacker.facing * move.knockback;
  if (!defender.onGround) defender.vy = -3;
  if (move.name === 'sweep') { defender.vy = -6; defender.onGround = false; }
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  defender.meter = Math.min(100, defender.meter + 4);
  match.hitstop = move.damage >= 12 ? 9 : 6;
  match.shake = move.damage >= 12 ? 7 : 3;
  spawnSpark(match, hx, hy, move.name === 'special' ? '#ffd24a' : '#ffe9a8', 16, 6);
  if (move.name === 'special') spawnSplash(match, hx, hy, '#7fd4ff');
  announce(match, `-${move.damage}`, hx, hy - 52, '#ffd24a');
  if (defender.hp <= 0) endRound(match, attacker, defender, 'K.O.');
  return 'hit';
}

function launchSpecial(match, attacker, move) {
  if (attacker.def.specialKind === 'wave') {
    // Brine hurls a tidal wave rolling along the causeway.
    match.projectiles.push({
      x: attacker.x + attacker.facing * 70, y: ARENA.floorY - 46,
      vx: attacker.facing * 9, owner: attacker, damage: move.damage,
      kind: 'wave', life: 150, w: 64, h: 92, move,
    });
    spawnSplash(match, attacker.x + attacker.facing * 70, ARENA.floorY - 20, '#7fd4ff');
  } else {
    // Cinder dashes forward wreathed in embers; the dash itself is the hit.
    attacker.vx = attacker.facing * 13;
    match.projectiles.push({
      x: attacker.x + attacker.facing * 40, y: attacker.y - 80,
      vx: attacker.facing * 13, owner: attacker, damage: move.damage,
      kind: 'dash', life: 14, w: 90, h: 110, move, follows: attacker,
    });
    spawnSpark(match, attacker.x, attacker.y - 80, '#ff8a3d', 12, 5);
  }
}

function updateProjectiles(match, p1, p2) {
  for (const pr of match.projectiles) {
    if (pr.follows) { pr.x = pr.follows.x + pr.follows.facing * 40; pr.y = pr.follows.y - 80; }
    else pr.x += pr.vx;
    pr.life--;
    const target = pr.owner === p1 ? p2 : p1;
    if (target.state !== 'ko') {
      const box = { x: pr.x - pr.w / 2, y: pr.y - pr.h / 2, w: pr.w, h: pr.h };
      if (rectsOverlap(box, bodyBox(target))) {
        applyHit(match, pr.owner, target, pr.move, pr.x, pr.y - 40, true);
        pr.life = 0;
      }
    }
    if (pr.kind === 'wave' && Math.random() < 0.6) {
      match.particles.push({
        x: pr.x + (Math.random() - 0.5) * 40, y: ARENA.floorY - 6,
        vx: (Math.random() - 0.5) * 2, vy: -2 - Math.random() * 3,
        life: 16, maxLife: 16, size: 2 + Math.random() * 3, color: '#7fd4ff', kind: 'drop',
      });
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < ARENA.width + 80);
}

// --- rounds -----------------------------------------------------------------

function endRound(match, winner, loser, reason) {
  if (match.phase !== 'fight') return;
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.winner = winner;
  match.roundEndReason = reason;
  winner.roundsWon += 1;
  winner.state = 'win'; winner.stateT = 0; winner.attack = null;
  loser.state = 'ko'; loser.stateT = 0; loser.attack = null; loser.koT = 0;
  match.shake = 10;
  spawnSpark(match, loser.x, loser.y - 90, '#ffffff', 26, 8);
}

function endMatch(match, winner) {
  match.phase = 'matchEnd';
  match.phaseT = 0;
  match.matchWinner = winner;
  winner.state = 'win'; winner.stateT = 0;
}

// --- per-frame update ---------------------------------------------------------

export function updateCombat(match, p1, p2, dt) {
  // Hitstop freezes the fighters (particles still drift).
  if (match.hitstop > 0) { match.hitstop -= dt; updateParticles(match, dt); return; }
  if (match.shake > 0) match.shake = Math.max(0, match.shake - 0.6 * dt);

  if (match.phase === 'intro') {
    match.phaseT += dt;
    if (match.phaseT >= 75) { match.phase = 'fight'; match.phaseT = 0; }
  } else if (match.phase === 'fight') {
    match.timerFrames += dt;
    if (match.timerFrames >= 60) {
      match.timerFrames = 0;
      match.timer -= 1;
      if (match.timer <= 0) {
        if (p1.hp === p2.hp) { match.timer = ROUND_TIME; match.timerFrames = 0; }
        else endRound(match, p1.hp > p2.hp ? p1 : p2, p1.hp > p2.hp ? p2 : p1, 'TIME');
      }
    }
  } else if (match.phase === 'roundEnd') {
    match.phaseT += dt;
    if (match.phaseT >= 150) {
      if (match.winner.roundsWon >= ROUNDS_TO_WIN) endMatch(match, match.winner);
      else { match.round += 1; resetRound(match, p1, p2); }
    }
  }

  updateFighter(match, p1, p2);
  updateFighter(match, p2, p1);
  updateProjectiles(match, p1, p2);
  separateFighters(p1, p2);
  updateParticles(match, dt);
  for (const a of match.announcements) { a.life -= dt; a.y -= 0.6 * dt; }
  match.announcements = match.announcements.filter((a) => a.life > 0);
}

function updateFighter(match, f, foe) {
  f.stateT += 1;
  if (f.flashT > 0) f.flashT -= 1;

  // Face the opponent whenever free to act.
  if (['idle', 'walk', 'crouch', 'jump'].includes(f.state)) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case 'attack': {
      const atk = f.attack;
      atk.t += 1;
      const total = atk.move.startup + atk.move.active + atk.move.recovery;
      if (match.phase === 'fight') resolveAttack(match, f, foe);
      if (atk.t >= total) { f.state = 'idle'; f.stateT = 0; f.attack = null; f.vx = 0; }
      break;
    }
    case 'hit': {
      if (f.stateT >= (f.stunFrames || 14)) { f.state = 'idle'; f.stateT = 0; }
      break;
    }
    case 'block': {
      if (f.stateT >= (f.stunFrames || 10)) { f.state = 'idle'; f.stateT = 0; }
      break;
    }
    case 'ko': {
      f.koT += 1;
      break;
    }
    default:
      break;
  }

  // Gravity and floor.
  if (!f.onGround || f.vy !== 0) {
    f.vy += ARENA.gravity;
    f.y += f.vy;
    if (f.y >= ARENA.floorY) {
      f.y = ARENA.floorY; f.vy = 0;
      if (!f.onGround) { f.onGround = true; spawnDust(match, f.x, ARENA.floorY, 5); }
    }
  }
  // Friction / knockback decay.
  f.x += f.vx;
  if (f.state === 'hit' || f.state === 'block') f.vx *= 0.86;
  else if (f.onGround && f.state !== 'walk') f.vx *= 0.7;
  f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));
}

function separateFighters(p1, p2) {
  const minGap = 58;
  const gap = p2.x - p1.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    p1.x = Math.max(ARENA.leftWall, p1.x - push * dir);
    p2.x = Math.min(ARENA.rightWall, p2.x + push * dir);
  }
}

function updateParticles(match, dt) {
  for (const p of match.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += p.kind === 'dust' ? -0.02 : 0.12;
  }
  match.particles = match.particles.filter((p) => p.life > 0);
}
