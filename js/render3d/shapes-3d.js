// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D mode's building blocks, as plain data (no Three.js here, so models
// can be checked by the tests). A model is a list of simple shapes, like
// modelling clay; js/render3d/three-build.js turns each into a Three.js mesh.
// Units are the 2D game's pixels, facing right: x forward, y UP from the feet
// (the 2D drawings use y down), z towards the camera (+) or away (-).
// Every shape: { shape, color, bone ('body' unless said), ... }
//   ball  { at, r: number or [rx, ry, rz], rot? [x, y, z] }   a (squashed) sphere
//   cone  { at (base centre), r, h, dir [x, y, z] }           tip at at + dir * h
//   tube  { path: [[x, y, z], ...], r }                       a rounded tube through the points
//   box   { at (centre), size: [w, h, d], rot? }
//   ring  { at, r, tube, axis [x, y, z] }                     a doughnut around that axis
//   fin   { pts: [[x, y], ...], z, depth }                    a flat shape, `depth` thick, at z
//         or { pts (about `at`), at, rot?, depth }            the same, placed at `at` and turned by rot
// Optional: soft: no outline (tufts of fur); show: 'tongue' (only now and then); face [x, y, z]: a flat shape's thin side
// (its z) turned to lie against a surface facing that way; eye / shine: part of an eye
// (js/render3d/face-3d.js); ink: false for no outline; sway, root, side, gain: a loose
// part that swings on a spring (see swing below).
(function (AR) {
  'use strict';

  // The shared skeleton (the 2D one in js/animals/draw-animal.js, y up).
  const RIG = Object.freeze({
    body: Object.freeze({ x: 0, y: 72, rx: 34, ry: 42, rz: 34 }), // chubby: as deep as it is wide
    head: Object.freeze({ x: 10, y: 128, r: 30 }),
    hipY: 38,
    hipZ: 13,
    shoulder: Object.freeze([6, 96]),
    shoulderZ: 24,
  });
  const OUTLINE = '#2b0f15';
  const WHITE = '#ffffff';

  const freeze = (s) => Object.freeze(s);
  const S = {
    ball: (at, r, color, more = {}) => freeze({ shape: 'ball', at, r, color, ...more }),
    cone: (at, r, h, dir, color, more = {}) => freeze({ shape: 'cone', at, r, h, dir, color, ...more }),
    tube: (path, r, color, more = {}) => freeze({ shape: 'tube', path, r, color, ...more }),
    box: (at, size, color, more = {}) => freeze({ shape: 'box', at, size, color, ...more }),
    ring: (at, r, tube, axis, color, more = {}) => freeze({ shape: 'ring', at, r, tube, axis, color, ...more }),
    fin: (pts, z, depth, color, more = {}) => freeze({ shape: 'fin', pts, z, depth, color, ...more }),
  };
  // A flat shape placed at `at`, its points about it, turned by rot ([x, y, z] radians).
  const flat = (at, pts, depth, color, rot = null, more = {}) => S.fin(pts, at[2], depth, color, { at, ...(rot ? { rot } : {}), ...more });

  // A single feather, from its base [x, y, z] (y up) pointing at `angle` (radians,
  // 0 = forward, PI/2 = up), `len` long and `width` wide: a pointed vane with a
  // nick in one edge, and the pale shaft down its middle.
  const VANE = Object.freeze([[0, 0], [0.12, 0.3], [0.45, 0.5], [0.8, 0.38], [1, 0], [0.84, -0.3], [0.62, -0.42], [0.58, -0.24], [0.53, -0.44], [0.15, -0.32]]);
  function feather(base, angle, len, width, color, more = {}) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const pts = VANE.map(([t, w]) => [t * len * c - w * width * s, t * len * s + w * width * c]);
    const tip = (t) => [base[0] + t * len * c, base[1] + t * len * s, base[2]];
    return [
      flat(base, pts, 2, color, null, { coat: 'vane', ...more }),
      S.tube([tip(0.02), tip(0.9)], 1.1, darker(color, 1.25), { ink: false, ...more }),
    ];
  }

  // A point on the head, from the 2D drawings' offsets (dx forward, dy DOWN, as in 2D).
  const onHead = (dx, dy, z = 0) => [RIG.head.x + dx, RIG.head.y - dy, z];
  // A point from the 2D drawings' coordinates (x, y down) at depth z.
  const at2d = (x, y, z = 0) => [x, -y, z];

  // A point just on the head's skin, from the 2D drawings' offsets (dx forward,
  // dy down), on side `side` (+1 near the camera, -1 far): for stripes and slits.
  const onHeadSkin = (dx, dy, side = 1) => onHead(dx, dy, side * Math.sqrt(Math.max(0, (RIG.head.r + 0.6) ** 2 - dx * dx - dy * dy)));
  // A flat patch lying on the head's skin there (eardrums, markings).
  const onHeadPatch = (dx, dy, side, r, color) => {
    const at = onHeadSkin(dx, dy, side);
    return S.ball(at, r, color, { face: [at[0] - RIG.head.x, at[1] - RIG.head.y, at[2]], ink: false });
  };
  // Thin dark lines (whiskers, mouths) and tiny dark dots (nostrils), with no outline.
  const line = (pts, r = 0.9) => S.tube(pts, r, OUTLINE, { ink: false });
  const dot = (at, r = 1.3) => S.ball(at, r, OUTLINE, { ink: false });
  // n directions spread evenly round a sphere (a golden-angle spiral), for tufts of fur.
  const spread = (n) => Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
  });
  // A tuft of fur: a short, many-sided cone from `at`, pointing along dir.
  // Soft: no outline, so a coat of tufts looks soft rather than spiky (it still wears the fur coat).
  const tuft = (at, r, h, dir, color, more = {}) => S.cone(at, r, h, dir, color, { seg: 8, soft: true, ...more });
  // The way a tuft of fur lies on skin facing `out`: mostly along the skin,
  // combed down and back (like shingles), only lifting a little off it.
  function lie(out, comb = [-0.35, -1, 0]) {
    const dot = out.reduce((s, v, i) => s + v * comb[i], 0);
    const along = comb.map((v, i) => v - out[i] * dot); // the comb, flat on the skin
    const len = Math.hypot(...along) || 1;
    return along.map((v, i) => v / len + out[i] * 0.45);
  }
  // A fluffy clump: a soft ball (radius r) with tufts of fur sticking out all round it.
  const fluffy = (at, r, color, more = {}, tufts = 12) => [
    S.ball(at, r, color, more),
    ...spread(tufts).map((d) => tuft(at.map((v, i) => v + d[i] * r * 0.85), r * 0.36, r * 0.55, lie(d), color, more)),
  ];
  // A bushy tail: a fluffy clump at each point of `path` ([x, y, z], y up) with
  // the radius in `radii`, the last clump (the tip) in tipColor.
  const bushy = (path, radii, color, tipColor = color, more = {}) =>
    path.flatMap((p, i) => fluffy(p, radii[i], i === path.length - 1 ? tipColor : color, more, 10));
  // A long tail of hair (horses, unicorns): seven strands from `root` [x, y]
  // (y up) arching back and falling `len` down, fanned out front to back,
  // every third in `alt`, each ending in a wisp.
  const hairTail = (root, len, color, alt = color) => Array.from({ length: 7 }, (_, i) => {
    const off = i - 3;
    const [x, y, z] = [root[0], root[1], off * 2.8];
    const end = [x - 36 + off * 5, y - len + Math.abs(off) * 5, z * 1.8];
    const col = i % 3 === 1 ? alt : color;
    return [
      S.tube([[x, y, z * 0.3], [x - 28 - Math.abs(off), y - 2, z], end], 3.4 - Math.abs(off) * 0.35, col),
      tuft(end, 2.6, 9, [-0.2, -1, off * 0.1], col),
    ];
  }).flat();
  // A colour made darker (k < 1) or lighter (k > 1): for nose pads, wrinkles and tips.
  const darker = (color, k) => AR.color.adjust(color, (h) => ({ ...h, l: Math.min(1, h.l * k) }));

  // How far out the body's surface is at (x, y), on side `side` (+1 near, -1 far).
  function bodySurfaceZ(x, y, side = 1) {
    const B = RIG.body;
    const k = 1 - ((x - B.x) / B.rx) ** 2 - ((y - B.y) / B.ry) ** 2;
    return side * B.rz * Math.sqrt(Math.max(0, k));
  }
  // The body's half-width (towards the camera) at height y, for bands around it.
  const bodyRadiusAt = (y) => Math.sqrt(Math.max(0, 1 - ((y - RIG.body.y) / RIG.body.ry) ** 2)) * RIG.body.rx;

  // Both sides: build(side) runs for side +1 (near the camera) and -1 (far).
  const pair = (build) => [...build(1), ...build(-1)];

  // A band around the body at height y (snake stripes, armour, tiger stripes), tilted by `tilt`.
  const band = (y, tube, color, tilt = 0) =>
    S.ring([RIG.body.x, y, 0], bodyRadiusAt(y) * 0.99, tube, [Math.sin(tilt), Math.cos(tilt), 0], color);

  // A loose part (js/animals/sway.js): its shapes turn together on `kind`'s
  // spring (tail, ear, whisker, hair, trunk, antenna, fin) about `root`, a
  // point in the model; side +1 / -1 for one of a pair (so ears tip outwards);
  // gain: the share of the spring's swing it takes (big, heavy parts move less).
  const swing = (kind, root, shapes, side = 0, gain = 1) => shapes.map((s) => freeze({ ...s, sway: kind, root, side, gain }));

  // Fins (sharks, dolphins, fish), swaying from their bases: one standing up
  // from the back and swept back behind the head, and one lying flat against
  // each side (so a fin still shows when a big mane hides the back).
  const backFin = (pts, color, depth = 7) => swing('fin', [-24, 100, 0], [S.fin(pts, 0, depth, color)]);
  const SIDE_FIN = Object.freeze([[2, 84], [-12, 90], [-44, 62], [-28, 64], [-14, 72]]);
  const sideFins = (color) => pair((s) => swing('fin', [2, 84, s * 31], [S.fin(SIDE_FIN, s * 31, 4, color)], s));

  // A flowing mane down the back of the head (horses, unicorns): locks of hair
  // from a forelock on the crown to the neck, in turn in each of `colors`.
  const MANE = Object.freeze([[6, -32, 0.5], [-6, -34, 0.1], [-18, -28, -0.3], [-28, -16, -0.6], [-34, 0, -0.9], [-34, 16, -1.1], [-30, 30, -1.3]]);
  // Each lock ends in a pointed tip of hair, swept back and down.
  const maneLocks = (colors) => swing('hair', onHead(-14, -22), MANE.flatMap(([dx, dy, rot], i) => {
    const out = [dx / Math.hypot(dx, dy), -dy / Math.hypot(dx, dy)];
    const color = colors[i % colors.length];
    return [
      S.ball(onHead(dx, dy), [9 + (i % 2) * 2, 17, 10], color, { rot: [0, 0, rot] }),
      tuft(onHead(dx + out[0] * 6, dy - out[1] * 6, (i % 2 ? 3 : -3)), 6, 15, [out[0] - 0.5, out[1] - 0.5, 0], color),
    ];
  }), 0, 0.6);

  AR.shapes3d = Object.freeze({ ...S, RIG, OUTLINE, WHITE, onHead, onHeadSkin, onHeadPatch, line, dot, darker, flat, feather, spread, tuft, lie, fluffy, bushy, hairTail, at2d, bodySurfaceZ, bodyRadiusAt, pair, band, swing, backFin, sideFins, maneLocks });
})(window.AR = window.AR || {});
