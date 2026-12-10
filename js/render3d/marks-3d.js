// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fight marks in 3D (the rules: js/combat/injuries.js): bruises, scrapes and
// scratches lying flat on the skin where the hits landed, on the side facing
// the camera. As plain shapes (js/render3d/shapes-3d.js); rig-3d.js shows them.
//   AR.markShapes3d(mark) -> { bone, shapes }   for the head or body
//   AR.legMarkShapes3d(mark, r) -> shapes        around (0, 0, 0) on a leg of radius r
(function (AR) {
  'use strict';

  const { ball, tube, RIG } = AR.shapes3d;
  const { HEAD, surface, onSurface, outward } = AR.faceKit3d;
  const BODY = surface([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz]);
  const COLORS = Object.freeze({ bruise: ['#8c5aa8', '#6c3f8c'], scrape: ['#d65a56', '#b23c3a'], scratch: ['#b3263b'] });
  const LIFT = 0.5; // off the skin, so it never flickers into it
  // Where on each part marks go: a direction out of it (near side), spread by u, v.
  const SPOTS = Object.freeze({
    head: { s: HEAD, dir: (u, v) => [-0.2 + u * 0.35, -0.1 + v * 0.3, 0.9] },
    body: { s: BODY, dir: (u, v) => [0.1 + u * 0.4, v * 0.45, 0.85] },
  });

  const add = (a, b) => a.map((v, i) => v + b[i]);
  const times = (v, k) => v.map((x) => x * k);
  const unit = (v) => times(v, 1 / Math.hypot(...v));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // One mark at point p, lying flat against a surface facing n.
  function markAt(m, p, n) {
    const s = m.size;
    const at = add(p, times(n, LIFT));
    const flat = { face: n, ink: false };
    const [main, second] = COLORS[m.kind];
    if (m.kind === 'bruise') return [ball(at, [7 * s, 5 * s, 0.8], main, flat), ball(add(at, times(n, 0.3)), [4 * s, 3 * s, 0.8], second, flat)];
    const side = unit(cross(n, [0, 1, 0]).some((v) => v !== 0) ? cross(n, [0, 1, 0]) : [1, 0, 0]);
    const upward = unit(cross(side, n));
    const on = (a, b) => add(at, add(times(side, a * s), times(upward, b * s)));
    // Scrape: a ragged row of raw patches, darker in the middle.
    if (m.kind === 'scrape') {
      return [
        ball(on(-4, 1), [4.5 * s, 3 * s, 0.8], main, flat),
        ball(on(1, -0.5), [5 * s, 3.5 * s, 0.8], main, flat),
        ball(on(5.5, -2), [3 * s, 2.2 * s, 0.8], main, flat),
        ball(add(on(0, 0), times(n, 0.3)), [2.2 * s, 1.6 * s, 0.8], second, flat),
      ];
    }
    // Scratch: three thin claw lines, slanting across.
    const along = unit(add(side, times(upward, 0.8)));
    const apart = unit(add(upward, times(side, -0.8)));
    return [-1, 0, 1].map((k) => {
      const mid = add(at, times(apart, k * 3));
      return tube([add(mid, times(along, -5 * s)), add(mid, times(along, 5 * s))], 0.9, main, { ink: false });
    });
  }

  AR.markShapes3d = function (m) {
    const spot = SPOTS[m.zone];
    const dir = spot.dir(m.u, m.v);
    return { bone: m.zone === 'head' ? 'head' : 'body', shapes: markAt(m, onSurface(spot.s, dir), outward(spot.s, dir)) };
  };

  AR.legMarkShapes3d = (m, r) => markAt(m, [0, 0, r], [0, 0, 1]);
})(window.AR = window.AR || {});
