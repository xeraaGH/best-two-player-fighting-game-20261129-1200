// main.js — boots the game, runs the 60fps loop, and turns each player's
// intent into motion. Title -> rounds -> winner -> rematch.

import { ARENA, createFighter } from './fighters.js';
import { createMatch, resetRound, updateCombat, startAttack } from './combat.js';
import { Input, P1_KEYS, P2_KEYS, readFighterInput, cpuIntent } from './input.js';
import { render } from './render.js';
import { Sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const input = new Input();
const sfx = new Sfx();

const game = {
  phase: 'title',           // title | playing
  cpuOn: true,              // P2 is CPU until the title says otherwise
  p1: createFighter('brine', 430, 1),
  p2: createFighter('cinder', 850, -1),
  match: createMatch(),
  frame: 0,
};

resetRound(game.match, game.p1, game.p2);
game.match.phase = 'intro';

// A small handle the playtest script uses to drive the game deterministically
// (set HP, force a round end). It changes no rules; it only reads and pokes
// the same state the keyboard drives.
window.__tideEmber = {
  game,
  start: () => startMatch(),
  setHp: (who, hp) => { game[who].hp = hp; },
  setMeter: (who, m) => { game[who].meter = m; },
  setPos: (who, x) => { game[who].x = x; },
  state: () => ({
    phase: game.phase, matchPhase: game.match.phase,
    p1hp: game.p1.hp, p2hp: game.p2.hp,
    round: game.match.round, p1wins: game.p1.roundsWon, p2wins: game.p2.roundsWon,
  }),
};

function startMatch() {
  game.p1.roundsWon = 0;
  game.p2.roundsWon = 0;
  game.match.round = 1;
  game.phase = 'playing';
  resetRound(game.match, game.p1, game.p2);
  sfx.ensure();
  sfx.bell();
}

function canAct(f) {
  return ['idle', 'walk', 'crouch', 'jump'].includes(f.state);
}

// Apply one frame of intent to a fighter.
function applyIntent(f, foe, intent, keys) {
  if (!intent) return;
  if (intent.action === 'attack') {
    if (canAct(f) && game.match.phase === 'fight') {
      if (intent.move === 'special') f.meter -= 50;   // specials cost half a meter
      startAttack(f, intent.move);
      if (intent.move === 'special') sfx.special();
      else sfx.whiff();
    }
    return;
  }
  if (intent.action === 'meterEmpty') {
    return; // special pressed with no meter: nothing happens, by design
  }
  if (!canAct(f)) return;
  const onGround = f.onGround;

  if (intent.jump && onGround) {
    f.vy = f.def.jumpSpeed;
    f.onGround = false;
    f.state = 'jump';
    f.stateT = 0;
    return;
  }
  f.blocking = !!intent.block && onGround;
  f.crouching = !!intent.crouch && onGround;
  if (f.blocking || f.crouching) {
    f.state = f.crouching ? 'crouch' : 'idle';
    f.vx = 0;
    return;
  }
  if (intent.move !== 0 && onGround) {
    f.state = 'walk';
    f.walkPhase += 0.35;
    f.vx = intent.move * f.def.walkSpeed;
    f.x += f.vx;
    if (Math.random() < 0.12) {
      // Footstep dust, cheap and cheerful.
      game.match.particles.push({
        x: f.x - f.facing * 10, y: ARENA.floorY - 2,
        vx: -f.facing * 0.6, vy: -0.4, life: 12, maxLife: 12,
        size: 3, color: '#b8a88a', kind: 'dust',
      });
    }
  } else if (onGround) {
    f.state = 'idle';
    f.vx = 0;
  }
  if (!onGround) f.state = 'jump';
}

function step() {
  game.frame += 1;
  const t = game.frame;

  if (input.tap('KeyM')) sfx.toggleMute();
  if (input.tap('KeyC') && game.phase === 'title') game.cpuOn = !game.cpuOn;

  if (game.phase === 'title') {
    if (input.tap('Enter') || input.anyKey && input.tap('Space')) {
      startMatch();
    }
    // Idle demo behind the title: the two fighters face off.
    game.p1.state = 'idle';
    game.p2.state = 'idle';
  } else if (game.phase === 'playing') {
    if (game.match.phase === 'matchEnd' && input.tap('KeyR')) {
      startMatch();
    }

    const p1Intent = readFighterInput(input, P1_KEYS, game.p1, game.p2);
    const p2Intent = game.cpuOn
      ? cpuIntent(game.p2, game.p1, game.frame)
      : readFighterInput(input, P2_KEYS, game.p2, game.p1);

    // Title-screen keys must not leak into the first fight frame.
    if (game.match.phase === 'fight') {
      applyIntent(game.p1, game.p2, p1Intent, P1_KEYS);
      applyIntent(game.p2, game.p1, p2Intent, P2_KEYS);
    } else {
      game.p1.blocking = false; game.p2.blocking = false;
    }

    const prevPhase = game.match.phase;
    updateCombat(game.match, game.p1, game.p2, 1);
    if (game.match.phase === 'roundEnd' && prevPhase === 'fight') {
      if (game.match.roundEndReason === 'K.O.') sfx.ko();
      else sfx.bell();
    }
    if (game.match.phase === 'fight' && prevPhase === 'intro') sfx.bell();
  }

  render(ctx, game, t);
  input.endFrame();
  requestAnimationFrame(step);
}

requestAnimationFrame(step);
