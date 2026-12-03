// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Small math helpers shared by every system.
(function (AR) {
  'use strict';

  AR.math = Object.freeze({
    clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    // Do two boxes {x, y, w, h} overlap? Used for hitboxes later.
    overlaps: (a, b) =>
      a.x < b.x + b.w && b.x < a.x + a.w &&
      a.y < b.y + b.h && b.y < a.y + a.h,
    // Is the point (x, y) inside the box {x, y, w, h}? (Taps and clicks.)
    inside: (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h,
  });
})(window.AR = window.AR || {});
