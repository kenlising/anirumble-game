// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The guard meter: blocking can't last forever.
// Every blocked hit wears the guard down. 7 blocked punches or 5 blocked kicks
// in a row (or a mix) break it, leaving the blocker stunned and open.
// The wear wears off once the blocker steps out of their guard (walks, jumps,
// attacks) or goes a second without blocking a hit.
// Grab moves (hit.breaker) skip all this: they always break a block.
(function (AR) {
  'use strict';

  const MAX = 35;
  const WEAR = Object.freeze({ light: 5, heavy: 7 }); // 35/5 = 7 punches, 35/7 = 5 kicks
  const OTHER_WEAR = 5;    // blocked specials and projectiles count like a punch
  const RESET_FRAMES = 60; // a second without blocking a hit heals the guard
  const GUARD_STATES = new Set(['block', 'blockstun', 'idle']); // idle: the frame between blocks

  AR.GUARD = Object.freeze({ MAX, WEAR, BREAK_STUN: 50, BREAK_LAUNCH: 13 });

  AR.guard = Object.freeze({
    // How much a blocked hit wears the guard. Multi-hit moves set a smaller `wear` per hit.
    wearOf: (hit) => hit.wear ?? WEAR[hit.name] ?? OTHER_WEAR,

    // Wear the guard by one blocked hit. Returns true when it breaks.
    wear(def, hit) {
      def.guard += AR.guard.wearOf(hit) * (def.guardWear || 1); // cracked ribs wear it faster
      def.guardRest = 0;
      if (def.guard < MAX) return false;
      def.guard = 0;
      return true;
    },

    // Once per frame: let the wear fade when the fighter stops blocking.
    tick(f) {
      if (!f.guard) return;
      if (!GUARD_STATES.has(f.state) || ++f.guardRest > RESET_FRAMES) f.guard = 0;
    },
  });
})(window.AR = window.AR || {});
