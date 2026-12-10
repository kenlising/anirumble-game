// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// First person: walking round the foe. The fight stays on its straight line
// (the rules are the 2D game's); stepping left or right turns that line around
// the foe, across the stage's land, so the whole stage can be seen and walked
// round, and left and right feel like stepping sideways. Only the picture
// moves: the land is turned and shifted under the fight's line.
// As plain maths (no Three.js), in game pixels:
//   land:  the stage's ground, x across (the arena's middle at x = W/2), z depth
//   line:  the fight's line, at land point `at` (where the arena's middle is),
//          running along `angle` (0: along the land's x)
//   AR.createRoam() -> { angle, at: [x, z], step(strafe, me, foe), place() }
(function (AR) {
  'use strict';

  const { WIDTH: W } = AR.config;
  const ROAM = Object.freeze({
    most: 0.045,      // the most it swings round in a frame (radians), close up
    near: 90,         // closer than this to the foe, it turns as if this far
    wander: 320,      // how far the arena's middle may drift from the land's middle
    speed: 0.9,       // sidestepping speed, a share of walking speed
    clear: 1100,      // the land is kept clear of scenery this far from its middle
  });
  AR.ROAM = ROAM;

  // A point on the line (s from the arena's middle) as a land point.
  const onLand = (r, s) => [r.at[0] + Math.cos(r.angle) * s, r.at[1] + Math.sin(r.angle) * s];

  AR.createRoam = function () {
    const r = { angle: 0, at: [W / 2, 0] };

    // One frame of sidestepping (strafe -1 left, 1 right, as `me` sees it):
    // `me` circles `foe`, who stays where they are on the land.
    r.step = function (strafe, me, foe) {
      if (!strafe) return;
      const sf = foe.x - W / 2;
      const gap = Math.max(Math.abs(me.x - foe.x), ROAM.near);
      const pivot = onLand(r, sf);
      const swing = AR.math.clamp((me.stats.speed * ROAM.speed) / gap, 0, ROAM.most);
      r.angle -= strafe * swing;
      r.at = [pivot[0] - Math.cos(r.angle) * sf, pivot[1] - Math.sin(r.angle) * sf];
      // Keep the arena near the land's middle (the scenery stands farther out).
      const dx = r.at[0] - W / 2;
      const dz = r.at[1];
      const off = Math.hypot(dx, dz);
      if (off > ROAM.wander) r.at = [W / 2 + (dx * ROAM.wander) / off, (dz * ROAM.wander) / off];
    };

    // Where a fighter at line x stands on the land.
    r.landOf = (x) => onLand(r, x - W / 2);

    // How to place the land under the line, for Three.js: spin it by
    // `spin` (radians) about the up axis, then shift it by [x, z] (game pixels).
    r.place = function () {
      const [ax, az] = r.at;
      const c = Math.cos(r.angle);
      const s = Math.sin(r.angle);
      // The line's middle (land `at`) comes to the arena's middle, its direction to +x.
      return { spin: r.angle, x: W / 2 - (ax * c + az * s), z: ax * s - az * c };
    };

    return r;
  };
})(window.AR = window.AR || {});
