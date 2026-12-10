// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Gravity, floor, floating platforms, walls, and keeping two fighters from overlapping.
// Works on any "body": { x, y, vx, vy, w, h, grounded } where (x, y) is the feet.
// On a platform, body.platform is its index; body.drop counts down the frames
// it falls through platforms after dropping on purpose.
(function (AR) {
  'use strict';

  const { WIDTH, GROUND_Y, GRAVITY, WALL_MARGIN } = AR.config;
  const { clamp } = AR.math;

  const minX = (b) => b.w / 2 + WALL_MARGIN;
  const maxX = (b) => WIDTH - b.w / 2 - WALL_MARGIN;
  const atWall = (b) => b.x <= minX(b) || b.x >= maxX(b);
  const keepOnStage = (b) => { b.x = clamp(b.x, minX(b), maxX(b)); };
  const over = (p, x) => x >= p.x1 && x <= p.x2;

  function land(b, y, platform) {
    b.y = y;
    b.vy = 0;
    b.grounded = true;
    b.platform = platform;
    return true;
  }

  AR.physics = Object.freeze({
    keepOnStage,

    // The height of whatever is under x at or below y: a platform, or the floor.
    surfaceBelow(x, y, platforms = []) {
      return platforms.reduce((best, p) => (over(p, x) && p.y >= y - 1 && p.y < best ? p.y : best), GROUND_Y);
    },

    // Moves the body one frame. Returns true on the frame it lands. A body
    // standing on a platform that walks off its end starts falling.
    step(b, platforms = []) {
      const fromY = b.y;
      if (b.drop > 0) b.drop--;
      if (!b.grounded) b.vy += GRAVITY;
      b.x += b.vx;
      b.y += b.vy;
      keepOnStage(b);
      if (!b.grounded) {
        // Falling onto a platform from above (never from below, or while dropping through).
        if (b.vy > 0 && !(b.drop > 0)) {
          const i = platforms.findIndex((p) => fromY <= p.y && b.y >= p.y && over(p, b.x));
          if (i >= 0) return land(b, platforms[i].y, i);
        }
        if (b.y >= GROUND_Y) return land(b, GROUND_Y, null);
      } else if (b.platform != null && !(platforms[b.platform] && over(platforms[b.platform], b.x))) {
        b.grounded = false; // walked off the end
        b.platform = null;
        b.vy = 0;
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
