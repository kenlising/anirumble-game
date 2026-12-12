// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D camera, as plain maths. The fight stays on the 2D game's flat line
// (depth 0); 3D world units are 100 game pixels, x centred on the arena, y up
// from the floor. The camera looks straight along the depth (never tilted),
// so the fight's line shows on screen as a plain scale-and-shift of the 2D
// game: that is how 2D effects (sparks, projectiles, tags) are drawn on top
// in exactly the right place (affine()).
// It eases towards the fighters: between them, pulling back as they spread out.
// First person (eyes()): the camera is inside the player's head instead,
// looking at the foe, so the picture is no longer flat: the 2D effects are
// then placed one by one (js/render3d/fight-3d.js).
// Third person (behind()): the same, but from behind the player's shoulder,
// so the player's own animal shows in front, fighting the foe beyond it.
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
  // First person, in game pixels: eye height, how far behind the head's
  // centre the camera sits (so the arms show), where on the foe it looks, and
  // the nearest the foe counts as "ahead" (closer, it looks straight on), and
  // the nearest the eyes come to the foe: up close they draw back (the
  // player's own body is hidden), so the foe stays in view instead of filling it.
  const EYES = Object.freeze({ fov: 70, height: 128, back: 48, aim: 95, ahead: 70, ease: 0.3, view: 210 });
  // Third person, in game pixels: how far behind the player, how high above
  // its feet and how far out to the side (over its shoulder) the camera sits,
  // where it looks (past the player, at the foe's chest), and how fast it follows.
  const BEHIND = Object.freeze({ fov: 55, back: 270, height: 265, side: 190, aim: 80, ahead: 70, reach: 160, ease: 0.12 });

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

    EYES,

    // First person: where player `me`'s eyes are and what they look at (the
    // foe's chest), as world points { from, to }. `bob`: how far the body is
    // lowered (a crouching attack), in game pixels.
    eyes(me, foe, bob = 0) {
      const ahead = Math.abs(foe.x - me.x) >= EYES.ahead ? Math.sign(foe.x - me.x) : me.facing;
      const eyeY = me.y - EYES.height + bob;
      const back = Math.max(EYES.back, EYES.view - Math.abs(foe.x - me.x));
      const from = AR.camera3d.toWorld(me.x - ahead * back, eyeY);
      const to = Math.abs(foe.x - me.x) >= EYES.ahead
        ? AR.camera3d.toWorld(foe.x, foe.y - EYES.aim)
        : AR.camera3d.toWorld(me.x + ahead * 300, eyeY + 20);
      return { from, to };
    },

    BEHIND,

    // Third person: where the camera is and what it looks at, as world points
    // { from, to }: behind `me` (on the side away from the foe), looking at
    // the foe, or straight ahead past `me` when the foe is very close. side: how
    // far out to the side (towards the screen; negative: the far side).
    behind(me, foe, bob = 0, side = BEHIND.side) {
      const gap = Math.abs(foe.x - me.x);
      const ahead = gap >= BEHIND.ahead ? Math.sign(foe.x - me.x) : me.facing;
      const from = AR.camera3d.toWorld(me.x - ahead * BEHIND.back, me.y - BEHIND.height + bob, side);
      const lookX = me.x + ahead * Math.max(gap, BEHIND.reach);
      const to = AR.camera3d.toWorld(lookX, Math.min(foe.y, me.y) - BEHIND.aim + bob);
      return { from, to };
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
