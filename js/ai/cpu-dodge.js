// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The CPU sidestepping, when walking round in 3D (js/render3d/roam-3d.js):
// seeing the player's straight shot coming at it, it may step aside for a
// moment to dodge it, more often the harder it is (its level's `sidestep`).
// A homing shot follows, and a trap lying on the ground isn't coming, so it
// lets those be. Each shot is judged once, when it first comes near.
// Now and then (on Normal and Hard: its level's `circle`) it also circles
// round the player for a moment, to come at them from a new side.
//   AR.createCpuDodge({ self, foe, battle, level, rand }) -> { strafe() }
//     strafe(): this frame's sidestep for the CPU (-1, 0 or 1)
(function (AR) {
  'use strict';

  const DODGE = Object.freeze({ near: 320, frames: 30 }); // reacts to a shot this near; steps this long
  const CIRCLE = Object.freeze({ near: 140, far: 520, frames: 50 }); // circles only this far from the foe, this long
  const CIRCLE_STATES = new Set(['idle', 'walk']);

  AR.createCpuDodge = function ({ self, foe, battle, level = 'normal', rand = Math.random }) {
    const { sidestep: chance, circle } = AR.CPU_LEVELS[level];
    const judged = new WeakSet();
    let dir = 0;
    let left = 0; // frames of sidestepping still to go

    // A shot of the foe's flying at the CPU, near enough to worry about.
    const coming = (p) => p.owner === foe && !p.chase && !p.dead && p.vx
      && Math.sign(p.vx) === Math.sign(self.x - p.x) && Math.abs(self.x - p.x) < DODGE.near;

    return {
      strafe() {
        if (left > 0) { left--; return dir; }
        for (const p of battle.projectiles) {
          if (judged.has(p) || !coming(p)) continue;
          judged.add(p);
          if (rand() >= chance) continue;
          dir = rand() < 0.5 ? -1 : 1;
          left = DODGE.frames - 1;
          return dir;
        }
        const gap = Math.abs(self.x - foe.x);
        if (circle && CIRCLE_STATES.has(self.state) && gap > CIRCLE.near && gap < CIRCLE.far && rand() < circle) {
          dir = rand() < 0.5 ? -1 : 1;
          left = CIRCLE.frames - 1;
          return dir;
        }
        return 0;
      },
    };
  };
})(window.AR = window.AR || {});
