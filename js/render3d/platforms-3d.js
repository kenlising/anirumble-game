// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The floating platforms in 3D, one style per stage (the stage's platform.kind,
// the same styles as the 2D ones in js/world/scenery.js):
//   planks    - wooden boards across two beams (the farm)
//   driftwood - a raft of three logs tied with rope (the beach)
//   ice       - an ice ledge with a snow cap and icicles (the snow)
//   stone     - stone blocks with a gold trim (the temple)
//   coral     - a coral shelf with bumps and little branches (the reef)
// Plain shapes (js/render3d/shapes-3d.js) in game pixels, x across, y UP from
// the floor, z towards the camera, listed from the back to the front: they are
// drawn in that order and never hide a fighter (js/render3d/stage-3d.js).
// Every style's top is level with where the fighters stand on it.
(function (AR) {
  'use strict';

  const { box, ball, cone, tube } = AR.shapes3d;
  const { GROUND_Y } = AR.config;
  const SIZE = Object.freeze({ thick: 21, depth: 150 });
  const D = SIZE.depth / 2;

  // Evenly spaced positions from a to b, `step` apart (centred).
  function along(a, b, step) {
    const n = Math.max(1, Math.floor((b - a) / step));
    const start = a + (b - a - (n - 1) * step) / 2;
    return Array.from({ length: n }, (_, i) => start + i * step);
  }
  const wobble = (i) => [0, 6, 3, 9][i % 4]; // a little irregular, the same every time

  const STYLES = {
    planks(p, c, top, w, x) {
      return [
        ...[-D + 18, D - 18].map((z) => box([x, top - 16, z], [w - 10, 10, 14], c.under)), // beams
        ...along(p.x1, p.x2, 32).map((bx, i) => box([bx, top - 4.5, 0], [29, 9, SIZE.depth], i % 2 ? c.side : c.top)),
        box([x, top - 12, D - 4], [w - 10, 6, 6], c.under),
      ];
    },
    driftwood(p, c, top, w, x) {
      const log = (z, color) => tube([[p.x1 + 8, top - 10, z], [p.x2 - 8, top - 10, z]], 10, color);
      return [
        log(-45, c.side), log(0, c.top), log(45, c.side),
        ...[p.x1 + 32, p.x2 - 32].map((rx) => box([rx, top - 10, 0], [6, 22, 112], c.under)), // rope ties
      ];
    },
    ice(p, c, top, w, x) {
      return [
        box([x, top - SIZE.thick / 2, 0], [w, SIZE.thick, SIZE.depth], c.side),
        box([x, top - 3, 0], [w + 6, 6, SIZE.depth + 6], c.top), // snow cap
        ...along(p.x1 + 6, p.x2 - 6, 26).map((ix, i) => cone([ix, top - SIZE.thick, D - 8], 4.5, 10 + wobble(i) * 1.5, [0, -1, 0], c.side)),
        ...along(p.x1 + 10, p.x2 - 10, 40).map((sx, i) => ball([sx, top - 3, D + 2], [14, 4 + wobble(i) / 3, 6], c.top)), // snow lumps
      ];
    },
    stone(p, c, top, w, x) {
      const blocks = along(p.x1, p.x2, 50);
      return [
        ...blocks.map((bx, i) => box([bx, top - SIZE.thick / 2 - 2, 0], [47, SIZE.thick - 4, SIZE.depth], i % 2 ? c.side : c.under)),
        box([x, top - 2.5, 0], [w + 4, 5, SIZE.depth + 4], c.top), // gold trim along the top
        box([x, top - SIZE.thick + 1, D + 1], [w, 3, 3], c.top),
      ];
    },
    coral(p, c, top, w, x) {
      return [
        box([x, top - 12, 0], [w, 18, SIZE.depth], c.side),
        ...along(p.x1 + 20, p.x2 - 20, 56).map((bx, i) => tube([[bx, top - 20, D - 20], [bx + 4, top - 34 - wobble(i), D - 16], [bx - 6, top - 42 - wobble(i), D - 14]], 3.5, c.under)),
        ...along(p.x1 + 8, p.x2 - 8, 30).flatMap((bx, i) => [
          ball([bx, top - 4, -D + 14], [15, 6 + wobble(i) / 3, 14], i % 2 ? c.top : c.side),
          ball([bx + 10, top - 4, D - 14], [15, 6 + wobble(i + 1) / 3, 14], i % 2 ? c.side : c.top),
        ]),
      ];
    },
  };

  AR.PLATFORM_STYLES_3D = Object.freeze(Object.keys(STYLES));

  // One platform's shapes, back to front. p: { x1, x2, y } (2D, y down); look: the stage's platform look.
  AR.platform3d = function (p, look) {
    const style = STYLES[look.kind] || STYLES.planks;
    return style(p, look, GROUND_Y - p.y, p.x2 - p.x1, (p.x1 + p.x2) / 2)
      .slice().sort((a, b) => depthOf(a) - depthOf(b));
  };
  // How far forward a shape reaches (its front), for drawing back to front.
  function depthOf(s) {
    if (s.shape === 'box') return s.at[2] + s.size[2] / 2;
    if (s.shape === 'tube') return Math.max(...s.path.map((pt) => pt[2])) + s.r;
    if (s.shape === 'ball') return s.at[2] + [s.r].flat()[2 % [s.r].flat().length];
    return s.at[2];
  }
})(window.AR = window.AR || {});
