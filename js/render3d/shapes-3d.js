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
// Optional: show: 'tongue' (only now and then) or 'eyes' (not when knocked out).
(function (AR) {
  'use strict';

  // The shared skeleton (the 2D one in js/animals/draw-animal.js, y up).
  const RIG = Object.freeze({
    body: Object.freeze({ x: 0, y: 72, rx: 34, ry: 42, rz: 30 }),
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

  // A point on the head, from the 2D drawings' offsets (dx forward, dy DOWN, as in 2D).
  const onHead = (dx, dy, z = 0) => [RIG.head.x + dx, RIG.head.y - dy, z];
  // A point from the 2D drawings' coordinates (x, y down) at depth z.
  const at2d = (x, y, z = 0) => [x, -y, z];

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

  // The usual eyes (parts with their own eyes, like the frog's, replace them).
  const eyes = () => pair((s) => [
    S.ball(onHead(17, -4, s * 17), [6, 9, 6], WHITE, { bone: 'head' }),
    S.ball(onHead(22, -3, s * 19), 4.5, OUTLINE, { bone: 'head', show: 'eyes' }),
    S.tube([onHead(8, 18, s * 18), onHead(22, 12, s * 18)], 1.6, OUTLINE, { bone: 'head' }),
  ]);

  AR.shapes3d = Object.freeze({ ...S, RIG, OUTLINE, WHITE, onHead, at2d, bodySurfaceZ, bodyRadiusAt, pair, band, eyes });
})(window.AR = window.AR || {});
