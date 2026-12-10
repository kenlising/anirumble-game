// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D camera, as plain maths. The fight stays on the 2D game's flat line
// (depth 0); 3D world units are 100 game pixels, x centred on the arena, y up
// from the floor. The camera looks straight along the depth (never tilted),
// so the fight's line shows on screen as a plain scale-and-shift of the 2D
// game: that is how 2D effects (sparks, projectiles, tags) are drawn on top
// in exactly the right place (affine()).
// It eases towards the fighters: between them, pulling back as they spread out.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y } = AR.config;
  const U = 0.01;          // world units per game pixel
  const FOV = 30;          // vertical field of view, degrees
  const EASE = 0.08;       // share of the way to its target each frame
  const NEAR = 8.5;        // closest distance (fighters side by side)
  const FAR = 13;          // farthest distance
  const SPREAD = 0.55;     // extra distance per unit between the fighters
  const HEIGHT = 1.75;     // how high the camera looks (units above the floor)
  const MAX_SIDE = 3;      // how far it follows sideways from the middle
  const LIFT = 0.5;        // how much it rises to follow a fighter up high

  const clamp = AR.math.clamp;

  AR.camera3d = Object.freeze({
    U,
    FOV,

    // A game position (x, y down) as a 3D point [x, y, z] (z in game pixels too).
    toWorld: (x, y, z = 0) => [(x - W / 2) * U, (GROUND_Y - y) * U, z * U],

    // Where the camera wants to be for these fighters: { x, y, d (distance) }.
    target(fighters) {
      const xs = fighters.map((f) => f.x);
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      const gap = (Math.max(...xs) - Math.min(...xs)) * U;
      const highest = Math.max(...fighters.map((f) => (GROUND_Y - f.y) * U));
      return {
        x: clamp((mid - W / 2) * U, -MAX_SIDE, MAX_SIDE),
        y: HEIGHT + Math.max(0, highest - 1.6) * LIFT,
        d: clamp(NEAR + gap * SPREAD, NEAR, FAR),
      };
    },

    // One frame of easing from `cam` towards `goal` (a new object).
    ease: (cam, goal, k = EASE) => ({ x: cam.x + (goal.x - cam.x) * k, y: cam.y + (goal.y - cam.y) * k, d: cam.d + (goal.d - cam.d) * k }),

    // How the fight's line (depth 0) lands on screen, in game coordinates, for a
    // view `viewH` game pixels tall: game (x, y) shows at (k x + ex, k y + ey).
    affine(cam, viewH = H) {
      const f = viewH / 2 / (Math.tan((FOV * Math.PI) / 360) * cam.d); // pixels per world unit
      const k = U * f;
      return { k, ex: W / 2 - (W / 2) * k - cam.x * f, ey: H / 2 - GROUND_Y * k + cam.y * f };
    },
  });
})(window.AR = window.AR || {});
