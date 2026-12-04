// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Gravity, floor, walls, and keeping two fighters from overlapping.
// Works on any "body": { x, y, vx, vy, w, h, grounded } where (x, y) is the feet.
(function (AR) {
  'use strict';

  const { WIDTH, GROUND_Y, GRAVITY, WALL_MARGIN } = AR.config;
  const { clamp } = AR.math;

  const minX = (b) => b.w / 2 + WALL_MARGIN;
  const maxX = (b) => WIDTH - b.w / 2 - WALL_MARGIN;
  const atWall = (b) => b.x <= minX(b) || b.x >= maxX(b);
  const keepOnStage = (b) => { b.x = clamp(b.x, minX(b), maxX(b)); };

  AR.physics = Object.freeze({
    keepOnStage,

    // Moves the body one frame. Returns true on the frame it lands.
    step(b) {
      if (!b.grounded) b.vy += GRAVITY;
      b.x += b.vx;
      b.y += b.vy;
      keepOnStage(b);
      if (!b.grounded && b.y >= GROUND_Y) {
        b.y = GROUND_Y;
        b.vy = 0;
        b.grounded = true;
        return true;
      }
      return false;
    },

    // Push two bodies apart sideways so they never stand inside each other
    // (except during a move that passes over the foe: the Rabbit's vault).
    separate(a, b) {
      if (a.action?.passThrough || b.action?.passThrough) return;
      const minGap = (a.w + b.w) / 2;
      const overlapX = minGap - Math.abs(a.x - b.x);
      const overlapY = a.y - a.h < b.y && b.y - b.h < a.y;
      if (overlapX <= 0 || !overlapY) return;

      // dir: which way `a` gets pushed (-1 left, +1 right).
      const dir = a.x !== b.x ? Math.sign(a.x - b.x) : -a.facing;
      a.x += (dir * overlapX) / 2;
      b.x -= (dir * overlapX) / 2;
      keepOnStage(a);
      keepOnStage(b);

      // If one was pinned against a wall, the other takes the whole push.
      if (Math.abs(a.x - b.x) < minGap) {
        if (atWall(a)) b.x = a.x - dir * minGap;
        else a.x = b.x + dir * minGap;
        keepOnStage(a);
        keepOnStage(b);
      }
    },
  });
})(window.AR = window.AR || {});
