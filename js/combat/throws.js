// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Grab and throw (punch and kick together, js/combat/moves.js): when the
// throw's grab catches the foe, the thrower lifts them up and holds them a
// moment, then hurls them: forward, or over its head behind it if it holds
// back (away from the foe) as it lets go. The thrown fighter flies, hits the
// floor and lies there a moment (knocked down). If the thrower is hit while
// holding, it lets go. It all follows from the buttons, so online games agree.
//   AR.throws.grab(att, def)        the grab caught def: att starts holding it
//   AR.throws.place(def)            keeps a held fighter up in its thrower's arms
//   AR.throws.ready(att) -> bool    the hold is over: time to throw
//   AR.throws.release(att) -> { def, hit }  lets go: the hit to settle on def
(function (AR) {
  'use strict';

  const THROW = Object.freeze({
    hold: 22,   // frames the foe is held up before the throw
    reach: 62,  // held this far in front of the thrower (game pixels)
    lift: 70,   // and this high up
    hit: Object.freeze({ damage: 10, knockback: 9, hitstun: 34, blockstun: 0, hitstop: 8, launch: 11, melee: true }),
  });
  AR.THROW = THROW;

  AR.throws = Object.freeze({
    grab(att, def) {
      Object.assign(att, { state: 'throwing', attack: null, vx: 0, hold: { foe: def, frame: 0, back: false } });
      Object.assign(def, { state: 'held', heldBy: att, attack: null, action: null, actionQueue: [], stun: 0,
        vx: 0, vy: 0, grounded: false, platform: null, dash: null });
      AR.throws.place(def);
    },

    place(def) {
      const att = def.heldBy;
      def.x = att.x + att.facing * THROW.reach;
      def.y = att.y - THROW.lift;
      def.facing = -att.facing;
    },

    ready: (att) => att.state === 'throwing' && att.hold.frame >= THROW.hold,

    release(att) {
      const { foe: def, back } = att.hold;
      const dir = back ? -att.facing : att.facing;
      if (back) def.x = att.x - att.facing * THROW.reach; // swung over its head to behind it
      def.heldBy = null;
      Object.assign(att, { state: 'idle', hold: null });
      return { def, hit: { ...THROW.hit, dir } };
    },
  });
})(window.AR = window.AR || {});
