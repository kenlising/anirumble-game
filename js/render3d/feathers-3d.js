// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Body feathers: a bird's whole body covered evenly in small rounded feathers
// lying flat on the skin, overlapping like roof tiles and pointing back and
// down, as its wings and tail are (js/render3d/parts-3d.js), so the bird looks
// feathered all over rather than smooth with feathered wings. They grow from
// the same spots as fur (js/render3d/fur-3d.js AR.skinSpots3d): over the body,
// pale on the breast, and over the back and top of the head (never the face).
//   AR.feathers3d(look)   -> the feathers (none for an animal without feathers)
//   AR.PLUMAGE[animal]    -> how big its body feathers are: { len, wide }
(function (AR) {
  'use strict';

  const { ball, lie, darker } = AR.shapes3d;

  const PLUMAGE = Object.freeze({
    chicken: Object.freeze({ len: 11, wide: 7.5 }),  // plump and fluffy
    parrot: Object.freeze({ len: 9, wide: 6 }),
    flamingo: Object.freeze({ len: 9, wide: 5.5 }),  // sleek
  });
  AR.PLUMAGE = PLUMAGE;
  const COUNT = Object.freeze({ body: 70, belly: 26, head: 26 });
  const HEAD_SIZE = 0.65;   // finer on the head
  const LIFT = 0.3;         // how far a feather's tip lifts off the skin
  const COMB = [-1, -0.45, 0]; // the way feathers point: back and down
  const SHADE = 0.9;        // every third feather a shade darker (lightness x 0.9), so the rows show

  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // The turn (x, y, z radians, as Three.js applies them) that brings a shape's
  // y axis to `y` and its z axis to `z` (both unit, at right angles).
  function turnTo(y, z) {
    const x = cross(y, z);
    const m = (r, c) => [x, y, z][c][r]; // the turn as a matrix: its columns are the new axes
    const sy = Math.max(-1, Math.min(1, m(0, 2)));
    const ry = Math.asin(sy);
    if (Math.abs(sy) < 0.9999) return [Math.atan2(-m(1, 2), m(2, 2)), ry, Math.atan2(-m(0, 1), m(0, 0))];
    return [Math.atan2(m(2, 1), m(1, 1)), ry, 0];
  }
  AR.turnTo3d = turnTo;

  // One feather from a spot on the skin: a flat oval, its base on the skin, its tip lifting a little.
  function feather(spot, size, color) {
    const flatOn = lie(spot.out, COMB);
    const along = norm(flatOn.map((v, i) => v - spot.out[i] * 0.45)); // back along the skin
    const y = norm(along.map((v, i) => v + spot.out[i] * LIFT));       // tilted up off it
    const z = norm(cross(cross(y, spot.out), y));                       // the feather's face, outwards
    const len = size.len * (spot.bone === 'head' ? HEAD_SIZE : 1);
    const wide = size.wide * (spot.bone === 'head' ? HEAD_SIZE : 1);
    const at = spot.at.map((v, i) => v + y[i] * len * 0.5 + spot.out[i] * 1.2);
    return ball(at, [wide / 2, len / 2, 1.3], color, { rot: turnTo(y, z), soft: true, bone: spot.bone });
  }

  AR.feathers3d = function (look) {
    const size = PLUMAGE[look.animal];
    if (!size) return [];
    const c = look.colors;
    return AR.skinSpots3d(COUNT).map((spot, i) => {
      const color = spot.pale ? c.belly : c.body;
      return feather(spot, size, i % 3 === 0 ? darker(color, SHADE) : color);
    });
  };
})(window.AR = window.AR || {});
