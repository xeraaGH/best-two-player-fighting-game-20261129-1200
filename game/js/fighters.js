// fighters.js — who the two fighters are and what each of their moves does.
// BRINE is reach and weight: slow, long, heavy. CINDER is speed and fire:
// quick, short, and always moving. Every number here is a design decision
// about that match-up, not a copy of another game's frame data.

export const ARENA = {
  width: 1280,
  height: 720,
  floorY: 612,          // top of the causeway stones
  leftWall: 70,
  rightWall: 1210,
  gravity: 0.9,
};

// A move is: startup frames before the hit lands, active frames where the
// hitbox is out, recovery frames after it, then what the hit does.
export const MOVE_DEFS = {
  jab:     { startup: 5,  active: 3, recovery: 8,  damage: 5,  chip: 0, hitstun: 11, blockstun: 7,  knockback: 2.5, meter: 7,  height: 0 },
  heavy:   { startup: 13, active: 4, recovery: 18, damage: 12, chip: 2, hitstun: 17, blockstun: 11, knockback: 6,   meter: 11, height: 0 },
  sweep:   { startup: 10, active: 4, recovery: 20, damage: 8,  chip: 1, hitstun: 24, blockstun: 10, knockback: 3,   meter: 9,  height: -1 },
  uppercut:{ startup: 8,  active: 5, recovery: 22, damage: 12, chip: 2, hitstun: 20, blockstun: 12, knockback: 5,   meter: 11, height: 1 },
  special: { startup: 11, active: 6, recovery: 26, damage: 18, chip: 4, hitstun: 24, blockstun: 16, knockback: 9,   meter: 0,  height: 0 },
};

export const FIGHTER_DEFS = {
  brine: {
    id: 'brine',
    name: 'BRINE',
    title: 'the Tide-Caller',
    // Visual identity: tall, broad, deep sea-teal with foam white and coral.
    colors: { skin: '#2e6f7e', cloth: '#0f3d4d', trim: '#9fe8d8', accent: '#ff7a5c', hair: '#d8f4ee' },
    scale: 1.28,            // taller than Cinder
    walkSpeed: 3.1,
    jumpSpeed: -15.5,
    // Reach is Brine's whole game: the trident out-ranges everything Cinder has.
    reach:   { jab: 78,  heavy: 168, sweep: 118, uppercut: 84,  special: 0 },
    damage:  { jab: 5,   heavy: 13,  sweep: 8,   uppercut: 12,  special: 18 },
    hitstun: { jab: 11,  heavy: 18,  sweep: 26,  uppercut: 20,  special: 26 },
    startup: { jab: 6,   heavy: 15,  sweep: 11,  uppercut: 9,   special: 13 },
    recovery:{ jab: 9,   heavy: 20,  sweep: 22,  uppercut: 24,  special: 28 },
    specialKind: 'wave',   // throws a tidal wave projectile down the causeway
    blurb: 'Slow tide, long trident. Keep Cinder out, punish her whiffs.',
  },
  cinder: {
    id: 'cinder',
    name: 'CINDER',
    title: 'the Ember Dancer',
    // Visual identity: short, slim, ember orange and ash black with gold.
    colors: { skin: '#e07840', cloth: '#2b1210', trim: '#ffc46b', accent: '#ff3d2e', hair: '#ff9a3d' },
    scale: 1.1,
    walkSpeed: 4.6,
    jumpSpeed: -16.5,
    // Cinder has to get in close, but once she is there she is faster.
    reach:   { jab: 58,  heavy: 98,  sweep: 92,  uppercut: 78,  special: 0 },
    damage:  { jab: 4,   heavy: 9,   sweep: 7,   uppercut: 13,  special: 16 },
    hitstun: { jab: 10,  heavy: 15,  sweep: 24,  uppercut: 22,  special: 22 },
    startup: { jab: 4,   heavy: 11,  sweep: 9,   uppercut: 7,   special: 9 },
    recovery:{ jab: 7,   heavy: 15,  sweep: 18,  uppercut: 20,  special: 24 },
    specialKind: 'dash',   // ember dash: a lunging strike that carries her forward
    blurb: 'Fast hands, short reach. Slip inside the trident and stay there.',
  },
};

// Build a live fighter object from a definition and a spawn position.
export function createFighter(defId, x, facing) {
  const def = FIGHTER_DEFS[defId];
  return {
    defId,
    def,
    x,
    y: ARENA.floorY,        // feet on the stones
    vx: 0,
    vy: 0,
    facing,                 // 1 faces right, -1 faces left
    onGround: true,
    hp: 100,
    meter: 0,
    roundsWon: 0,
    state: 'idle',          // idle | walk | jump | crouch | attack | hit | block | ko | win
    stateT: 0,              // frames spent in this state
    attack: null,           // { move, t, hasHit, def }
    blocking: false,        // block key held this frame
    crouching: false,
    flashT: 0,              // white flash frames after being hit
    koT: 0,
    walkPhase: 0,
  };
}

// The move table a fighter actually uses: base frame data, tuned per fighter.
export function moveData(fighter, moveName) {
  const base = MOVE_DEFS[moveName];
  const d = fighter.def;
  return {
    name: moveName,
    startup: d.startup[moveName],
    active: base.active,
    recovery: d.recovery[moveName],
    damage: d.damage[moveName],
    chip: base.chip,
    hitstun: d.hitstun[moveName],
    blockstun: base.blockstun,
    knockback: base.knockback,
    meter: base.meter,
    reach: d.reach[moveName],
    height: base.height,    // -1 low (sweep), 0 mid, 1 high (uppercut)
    kind: d.specialKind,
  };
}

// Body box the fighter occupies, used for pushback and hurtboxes.
export function bodyBox(f) {
  const w = 54 * f.def.scale;
  const h = 148 * f.def.scale * (f.crouching || f.state === 'crouch' ? 0.72 : 1);
  return { x: f.x - w / 2, y: f.y - h, w, h };
}
