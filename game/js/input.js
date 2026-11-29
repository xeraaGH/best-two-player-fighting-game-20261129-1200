// input.js — keyboard state for both players, plus edge detection so a tap
// is one attack, not a held-down autofire. Also the tiny CPU that can play
// player 2, so the game is playable solo and demonstrable.

export class Input {
  constructor() {
    this.down = new Set();      // keys currently held (by code)
    this.pressed = new Set();   // keys pressed since the last frame was read
    this.released = new Set();
    this.anyKey = false;        // any key at all, for title screens
    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.pressed.add(e.code);
        this.anyKey = true;
      }
      this.down.add(e.code);
    };
    this.onKeyUp = (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  held(code) { return this.down.has(code); }
  tap(code) { return this.pressed.has(code); }

  // Call once per frame after the game has read the input.
  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.anyKey = false;
  }
}

// Key maps: P1 on the left hand, P2 on arrows + the keys beside them.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', special: 'Slash',
};

// Read one player's intent for this frame. Returns null when the player
// cannot act (mid-attack, stunned, down).
export function readFighterInput(input, keys, fighter, foe) {
  const left = input.held(keys.left);
  const right = input.held(keys.right);
  const jumpHeld = input.held(keys.jump);
  const blockHeld = input.held(keys.block);
  const jab = input.tap(keys.jab);
  const heavy = input.tap(keys.heavy);
  const special = input.tap(keys.special);

  // Attacks: crouch + heavy is a sweep, jump + heavy is an uppercut,
  // a clean heavy is the long poke. Special needs a half-full meter.
  if (jab) return { action: 'attack', move: 'jab' };
  if (heavy) {
    if (blockHeld || fighter.crouching) return { action: 'attack', move: 'sweep' };
    if (jumpHeld) return { action: 'attack', move: 'uppercut' };
    return { action: 'attack', move: 'heavy' };
  }
  if (special) {
    if (fighter.meter >= 50) return { action: 'attack', move: 'special' };
    return { action: 'meterEmpty' };
  }

  // Movement. Holding towards the opponent walks; holding away blocks.
  const toward = fighter.facing === 1 ? right : left;
  const away = fighter.facing === 1 ? left : right;
  const move = (left ? -1 : 0) + (right ? 1 : 0);
  return {
    action: 'move',
    move,
    jump: input.tap(keys.jump),
    block: blockHeld || away,
    crouch: blockHeld && !away,
    toward,
  };
}

// --- a simple CPU for player 2 ---------------------------------------------
// It walks in, pokes at range, blocks sometimes, and spends its meter.
// Good enough to demo the game and to let one person play both sides.

export function cpuIntent(fighter, foe, frame) {
  const dist = Math.abs(foe.x - fighter.x);
  const toward = foe.x > fighter.x ? 1 : -1;
  const r = Math.random();
  const inRange = (reach) => dist < reach + 30;

  if (fighter.state === 'attack' || fighter.state === 'hit' || fighter.state === 'block') {
    return { action: 'move', move: 0, jump: false, block: false, crouch: false, toward: false };
  }
  // Sometimes hold block when the foe is winding up.
  if (foe.state === 'attack' && foe.attack && foe.attack.t < foe.attack.move.startup && r < 0.45) {
    return { action: 'move', move: 0, jump: false, block: true, crouch: r < 0.5, toward: false };
  }
  if (fighter.meter >= 50 && dist < 420 && r < 0.25) {
    return { action: 'attack', move: 'special' };
  }
  if (inRange(fighter.def.reach.heavy) && r < 0.3) return { action: 'attack', move: 'heavy' };
  if (inRange(fighter.def.reach.jab) && r < 0.45) return { action: 'attack', move: 'jab' };
  if (dist > fighter.def.reach.heavy + 40) {
    return { action: 'move', move: toward, jump: false, block: false, crouch: false, toward: true };
  }
  if (r < 0.06) return { action: 'move', move: 0, jump: true, block: false, crouch: false, toward: false };
  if (r < 0.12) return { action: 'attack', move: 'sweep' };
  return { action: 'move', move: 0, jump: false, block: false, crouch: false, toward: false };
}
