// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Every attack is data, measured in frames (60 per second):
//   startup  - wind-up before it can hit
//   active   - frames the hitbox is live
//   recovery - cool-down where the attacker can't act
// box: hitbox relative to the attacker's feet, x measured forward from the centre.
// kind: punch or kick (which limb swings). aim: mid, up (held up) or low (held down).
// crouch: the attacker ducks, so high attacks pass over them.
// wear: how much a blocked one wears the guard (js/combat/guard.js).
(function (AR) {
  'use strict';

  const move = (m) => Object.freeze({ ...m, box: Object.freeze(m.box) });

  AR.MOVES = Object.freeze({
    light: move({
      name: 'light', kind: 'punch', aim: 'mid', startup: 5, active: 3, recovery: 9,
      damage: 5, knockback: 4, hitstun: 15, blockstun: 9, hitstop: 5,
      box: { x: 10, y: 125, w: 80, h: 30 },
    }),
    heavy: move({
      name: 'heavy', kind: 'kick', aim: 'mid', startup: 11, active: 4, recovery: 18,
      damage: 11, knockback: 8, hitstun: 22, blockstun: 14, hitstop: 8,
      box: { x: 10, y: 95, w: 100, h: 40 },
    }),
    // Up + punch: a rising uppercut. Short reach, but it knocks the foe up and catches jumpers.
    uppercut: move({
      name: 'uppercut', kind: 'punch', aim: 'up', startup: 7, active: 4, recovery: 15, wear: 5,
      damage: 6, knockback: 3, hitstun: 22, blockstun: 10, hitstop: 7, launch: 7,
      box: { x: 0, y: 200, w: 75, h: 85 },
    }),
    // Down + punch: a quick crouching jab at the legs. Punches and uppercuts pass over it.
    lowPunch: move({
      name: 'lowPunch', kind: 'punch', aim: 'low', crouch: true, startup: 4, active: 3, recovery: 9, wear: 5,
      damage: 4, knockback: 3, hitstun: 14, blockstun: 8, hitstop: 4,
      box: { x: 10, y: 55, w: 80, h: 30 },
    }),
    // Up + kick: a high kick at head height that also stops jump-ins.
    highKick: move({
      name: 'highKick', kind: 'kick', aim: 'up', startup: 10, active: 4, recovery: 19, wear: 7,
      damage: 10, knockback: 7, hitstun: 22, blockstun: 13, hitstop: 8,
      box: { x: 10, y: 175, w: 95, h: 55 },
    }),
    // Down + kick: a crouching sweep along the floor that trips the foe up.
    sweep: move({
      name: 'sweep', kind: 'kick', aim: 'low', crouch: true, startup: 9, active: 4, recovery: 22, wear: 7,
      damage: 8, knockback: 5, hitstun: 22, blockstun: 13, hitstop: 7, launch: 4,
      box: { x: 10, y: 32, w: 110, h: 32 },
    }),
  });

  // Which move a button press makes, by the direction held (up, down or neither).
  const PICK = Object.freeze({
    punch: Object.freeze({ mid: 'light', up: 'uppercut', low: 'lowPunch' }),
    kick: Object.freeze({ mid: 'heavy', up: 'highKick', low: 'sweep' }),
  });
  AR.pickMove = (kind, held) => PICK[kind][held.up && !held.down ? 'up' : held.down && !held.up ? 'low' : 'mid'];

  // A crouching fighter stands this tall, so high attacks pass over them.
  AR.CROUCH_HEIGHT = 90;

  AR.moveLength = (m) => m.startup + m.active + m.recovery;
})(window.AR = window.AR || {});
