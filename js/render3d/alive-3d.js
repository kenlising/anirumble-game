// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// What makes a 3D fighter feel alive (the picture only: the fight is untouched).
//   blink - every 2 to 5 seconds the eyes squash shut for a moment
//   squash and stretch - the body breathes standing still, bounces as it
//     walks, stretches as it leaps, squashes as it lands, and scrunches when
//     hit or using a skill. Height goes up as width goes down, so it keeps
//     its size, like a water balloon.
// AR.createAlive3d(rand) -> { update(f) -> { blink: 0 (open) .. 1 (shut), sx, sy } }
// Time is the fighter's own frame count (f.age), so it runs at game speed
// however fast the screen draws.
(function (AR) {
  'use strict';

  const BLINK = Object.freeze({ every: 120, spread: 180, frames: 8 }); // 2 + 0..3 seconds; shut for 8 frames
  const LAND_FRAMES = 9;
  const STRETCH = Object.freeze({
    land: 0.18, rise: 1.1, fall: 1.03, walk: 0.05, breathe: 0.022, hit: 0.92, skill: 0.93, attack: 0.97,
  });
  const BREATHING = new Set(['idle', 'block']);
  const HURT = new Set(['hitstun', 'blockstun']);

  // How tall the body is this frame (1 = as built).
  function height(f, landing) {
    if (f.state === 'ko') return 1;
    if (landing > 0) return 1 - STRETCH.land * (landing / LAND_FRAMES);
    if (!f.grounded) return f.vy < 0 ? STRETCH.rise : STRETCH.fall;
    if (f.state === 'walk') return 1 + STRETCH.walk * Math.abs(Math.sin(f.age * 0.25));
    if (BREATHING.has(f.state)) return 1 + STRETCH.breathe * Math.sin(f.age * 0.07);
    if (HURT.has(f.state)) return STRETCH.hit;
    if (f.state === 'special') return STRETCH.skill;
    if (f.state === 'attack') return STRETCH.attack;
    return 1;
  }

  AR.createAlive3d = function (rand = Math.random) {
    let nextBlink = null;
    let lastAge = null;
    let wasGrounded = true;
    let landing = 0;
    const later = (age) => age + BLINK.every + rand() * BLINK.spread;

    return {
      update(f) {
        const age = f.age;
        if (lastAge === null || age < lastAge) { nextBlink = later(age); wasGrounded = f.grounded; landing = 0; } // a new round
        else if (age > lastAge) {
          landing = f.grounded && !wasGrounded ? LAND_FRAMES : Math.max(0, landing - (age - lastAge));
          wasGrounded = f.grounded;
        }
        lastAge = age;

        let blink = 0;
        if (age >= nextBlink) {
          const t = age - nextBlink;
          if (t >= BLINK.frames) nextBlink = later(age);
          else blink = Math.sin((Math.PI * (t + 0.5)) / BLINK.frames);
        }
        const sy = height(f, landing);
        return { blink, sx: 1 / Math.sqrt(sy), sy };
      },
    };
  };

  AR.ALIVE_3D = Object.freeze({ BLINK, LAND_FRAMES });
})(window.AR = window.AR || {});
