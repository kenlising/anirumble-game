// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Every attack is data, measured in frames (60 per second):
//   startup  - wind-up before it can hit
//   active   - frames the hitbox is live
//   recovery - cool-down where the attacker can't act
// box: hitbox relative to the attacker's feet, x measured forward from the centre.
(function (AR) {
  'use strict';

  AR.MOVES = Object.freeze({
    light: Object.freeze({
      name: 'light', startup: 5, active: 3, recovery: 9,
      damage: 5, knockback: 4, hitstun: 15, blockstun: 9, hitstop: 5,
      box: Object.freeze({ x: 10, y: 125, w: 80, h: 30 }),
    }),
    heavy: Object.freeze({
      name: 'heavy', startup: 11, active: 4, recovery: 18,
      damage: 11, knockback: 8, hitstun: 22, blockstun: 14, hitstop: 8,
      box: Object.freeze({ x: 10, y: 95, w: 100, h: 40 }),
    }),
  });

  AR.moveLength = (m) => m.startup + m.active + m.recovery;
})(window.AR = window.AR || {});
