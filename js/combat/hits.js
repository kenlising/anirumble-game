// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Hitboxes, hurtboxes and what a hit does to its target.
// A hitbox is { box, hit, connected }: box is relative to the owner's feet
// (x measured forward), hit is the damage data, connected stops double hits.
(function (AR) {
  'use strict';

  // Blocked specials and projectiles still "chip" a little health (never the last point).
  const CHIP = 0.25;
  AR.CHIP = CHIP;
  const isSpecial = (hit) => !hit.name; // punches and kicks have a name (light, uppercut, sweep...)

  // Counter hit: a hit landing while the foe is still winding up or swinging
  // their own attack (not recovering from it) does more damage and stuns longer.
  const COUNTER = Object.freeze({ damage: 1.25, stun: 10, specialFrames: 10 });
  AR.COUNTER_HIT = COUNTER;
  // Juggles: a fighter knocked into the air can be hit this many times before
  // they fall out of reach (until they land).
  const JUGGLE_MAX = 3;
  AR.JUGGLE_MAX = JUGGLE_MAX;

  // A throw catches a fighter standing, walking, blocking or swinging, not one in the air or reeling.
  const GRABBABLE = new Set(['idle', 'walk', 'dash', 'block', 'blockstun', 'attack', 'takeoff']);

  const isActive = (atk) =>
    atk.frame >= atk.move.startup && atk.frame < atk.move.startup + atk.move.active;

  // Turn a relative box into a box in the arena, flipped for facing.
  function worldBox(f, box) {
    const { x, y, w, h } = box;
    return { x: f.facing > 0 ? f.x + x : f.x - x - w, y: f.y - y, w, h };
  }

  // The fighter's live hitbox this frame, from a punch/kick or a special.
  function currentHitbox(f) {
    if (f.state === 'attack') return isActive(f.attack) ? f.attack.hitbox : null;
    if (f.state === 'special') return f.action.hitbox;
    return null;
  }

  // A hit that gets through: damage, then flinch (or knockout).
  function land(def, hit) {
    def.hp = Math.max(def.keepAlive ? 1 : 0, def.hp - hit.damage); // keepAlive: the Training dummy and player
    def.flash = 6;
    // Armour (ultimates, Shell Spin): takes the damage but doesn't flinch.
    if (def.hp > 0 && def.state === 'special' && def.action.armor) return 'hit';

    def.attack = null;
    def.action = null;
    def.actionQueue = [];
    def.vx = hit.dir * hit.knockback;
    if (def.hp === 0) {
      def.state = 'ko';
      def.vx = hit.dir * 8;
      def.vy = -10;
      def.grounded = false;
      return 'hit';
    }
    def.state = 'hitstun';
    def.stun = hit.hitstun;
    def.launched = Boolean(hit.launch) || !def.grounded; // lands knocked down (js/fighters/fighter.js)
    if (!def.grounded) def.juggle++; // hit in the air: one more in the juggle
    if (hit.launch || !def.grounded) {
      def.vy = -(hit.launch || 6);
      def.grounded = false;
    }
    return 'hit';
  }

  AR.combat = Object.freeze({
    worldBox,
    currentHitbox,
    grabbable: (f) => f.grounded && GRABBABLE.has(f.state),

    // Caught mid-swing: winding up or swinging an attack, or just starting a special (not armoured).
    counterable(f) {
      if (f.state === 'attack') return f.attack.frame < f.attack.move.startup + f.attack.move.active;
      return f.state === 'special' && !f.action.armor && f.action.frame < COUNTER.specialFrames;
    },
    asCounter: (hit) => ({ ...hit, damage: hit.damage * COUNTER.damage, hitstun: (hit.hitstun || 0) + COUNTER.stun, counterHit: true }),

    // Juggled as much as allowed: out of reach until it lands.
    juggledOut: (f) => !f.grounded && f.state === 'hitstun' && f.juggle >= JUGGLE_MAX,

    // A fighter crouching for a low punch or sweep is shorter, so high attacks pass over them.
    hurtbox(f) {
      const h = f.state === 'attack' && f.attack.move.crouch && f.grounded ? Math.min(f.h, AR.CROUCH_HEIGHT) : f.h;
      return { x: f.x - f.w / 2, y: f.y - h, w: f.w, h };
    },

    activeHitbox(f) {
      const hb = currentHitbox(f);
      return hb ? worldBox(f, hb.box) : null;
    },

    // hit: { damage, knockback, hitstun, blockstun, dir, launch?, breaker? }.
    // Returns 'hit', 'block', 'break' (the block was broken) or null.
    applyHit(def, hit) {
      if (def.state === 'ko' || def.state === 'down') return null;
      const guarding = def.state === 'block' || def.state === 'blockstun';
      if (!guarding || def.facing !== -hit.dir) return land(def, hit);
      // A grab tears the blocker out of their guard and throws them up.
      if (hit.breaker) return land(def, { ...hit, launch: AR.GUARD.BREAK_LAUNCH }) && 'break';
      // Too many blocked hits in a row: the guard breaks, leaving them open.
      if (AR.guard.wear(def, hit)) return land(def, { ...hit, knockback: 2, hitstun: AR.GUARD.BREAK_STUN }) && 'break';
      if (isSpecial(hit)) def.hp = Math.max(1, def.hp - hit.damage * CHIP);
      def.state = 'blockstun';
      def.stun = hit.blockstun;
      def.vx = hit.dir * hit.knockback * 0.6;
      return 'block';
    },
  });
})(window.AR = window.AR || {});
