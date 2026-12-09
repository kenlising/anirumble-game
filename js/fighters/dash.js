// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The dash: tap left or right twice quickly on the ground for a short burst of
// speed, towards the foe (dash in) or away (back off). A punch, kick or special
// can come straight out of it after the first few frames. Worked out only from
// the buttons each frame, so online games stay in step.
(function (AR) {
  'use strict';

  const DOUBLE_TAP = 12;   // frames allowed between the two taps
  const FRAMES = 14;       // how long a dash lasts
  const ACT_AFTER = 4;     // frames before an attack can cut the dash short
  const SPEED = 2.6;       // times the fighter's walk speed, easing off at the end
  const SIDES = Object.freeze([['left', -1], ['right', 1]]);

  AR.DASH = Object.freeze({ DOUBLE_TAP, FRAMES, ACT_AFTER, SPEED });

  AR.dash = Object.freeze({
    // Notes taps of left/right. Returns the dash direction (-1 or 1) on the
    // second tap of the same side in time, else 0.
    tapped(f, input) {
      for (const [button, dir] of SIDES) {
        if (!input.pressed[button]) continue;
        const again = f.lastTap && f.lastTap.dir === dir && f.age - f.lastTap.at <= DOUBLE_TAP;
        f.lastTap = again ? null : { dir, at: f.age };
        if (again) return dir;
      }
      return 0;
    },

    start(f, dir) {
      f.dash = { dir, frame: 0 };
      f.state = 'dash';
      f.vx = dir * f.stats.speed * SPEED; // off at full speed straight away
    },

    // The 'dash' state, every frame.
    update(f, input, world) {
      const d = f.dash;
      d.frame++;
      if (d.frame > ACT_AFTER && AR.actions.tryStart(f, input, world)) { f.dash = null; return; }
      const ease = d.frame > FRAMES - 4 ? (FRAMES - d.frame) / 4 : 1;
      f.vx = d.dir * f.stats.speed * SPEED * ease;
      if (d.frame >= FRAMES) {
        f.dash = null;
        f.state = 'idle';
      }
    },
  });
})(window.AR = window.AR || {});
