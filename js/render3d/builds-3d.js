// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D shapes of each build's feet and hands (which animal has which build:
// js/animals/builds.js): hooves, paws with toes, thin bird feet, flippers,
// claws, an elephant's round toenailed feet, a snake's tail tip.
// The body animal (look.animal) decides; the fused-in animal adds its parts.
// Feet and hands are shapes (js/render3d/shapes-3d.js) around the end of the
// limb, facing right: x forward, y up, z towards the camera.
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring } = AR.shapes3d;
  const HOOF = '#3b2a24';
  const NAIL = '#f1e7d4';
  const CLAW = '#fbf4e8';
  const HARD = Object.freeze({ coat: 'horn' }); // hooves, nails and claws: horn, not the animal's fur or scales

  const toes = (n, spread, make) => Array.from({ length: n }, (_, i) => make((i - (n - 1) / 2) * spread));

  // Feet: c is the foot colour (the animal's accent), body its body colour.
  const FEET = Object.freeze({
    paw: (c) => [ball([2, 0, 0], [12, 7, 10], c), ...toes(3, 5.5, (z) => ball([11, -1.5, z], 3.6, c))],
    hoof: (c, body) => [ball([3, 7, 0], [9, 4.5, 9], body), ball([3, 0, 0], [10, 7, 9], HOOF, HARD)],
    bird: (c) => [
      ...toes(3, 7, (z) => tube([[0, 0, 0], [17, -3, z * 1.1]], 2.4, c)),
      tube([[0, 0, 0], [-9, -3, 0]], 2.2, c),
    ],
    flipper: (c) => [ball([6, -1, 0], [17, 4.5, 13], c)],
    claw: (c) => [ball([2, 0, 0], [12, 7, 10], c), ...toes(3, 6, (z) => cone([11, -1, z], 2.4, 7, [1, -0.2, 0], CLAW, HARD))],
    stump: (c, body) => [ball([2, 1, 0], [14, 9, 13], body), ...toes(3, 7, (z) => ball([13, -2, z], 3.6, NAIL, HARD))],
    tailTip: (c, body) => [ball([-2, 0, 0], [10, 9, 9], body), cone([4, 0, 0], 8, 16, [1, 0.05, 0], body)], // the snake's tail, whipping out
  });

  // Hands: the end of the arm (a punch lands with it).
  const HANDS = Object.freeze({
    paw: (c) => [ball([0, 0, 0], 10, c)],
    hoof: (c, body) => [ball([0, 2, 0], [8, 7, 8], body), ball([2, -4, 0], [8, 6, 8], HOOF, HARD)],
    wing: (c) => [ball([2, 0, 0], [14, 9, 4], c), ball([10, -2, 0], [7, 5, 3], c)],
    fin: (c) => [ball([2, 0, 0], [13, 6, 9], c)],
    claw: (c) => [ball([0, 0, 0], 9.5, c), ...toes(2, 7, (z) => cone([8, 1, z], 2.2, 7, [1, 0.1, 0], CLAW, HARD))],
    stump: (c) => [ball([0, 0, 0], 11.5, c)],
  });

  AR.LIMB_ENDS_3D = Object.freeze({ FEET, HANDS });
  // The builds themselves (which animal has which) are shared with 2D: js/animals/builds.js.
  AR.build3d = AR.buildOf;

  // A snake's coiled tail, which it rests on instead of legs: rings piled up
  // under the body, and the end curling out behind.
  AR.coil3d = (c) => [
    ring([0, 9, 0], 25, 10, [0, 1, 0], c.body),
    ring([3, 27, 0], 20, 9.5, [0.08, 1, 0], c.body),
    tube([[-22, 8, -10], [-40, 6, -6], [-52, 12, 4]], 7, c.body),
    tube([[-52, 12, 4], [-58, 22, 10], [-54, 30, 12]], 4.5, c.body),
  ];

  // The shapes of a foot and a hand for this look, in its colours.
  AR.limbEnds3d = function (look) {
    const b = AR.build3d(look.animal);
    const c = look.colors;
    return Object.freeze({
      foot: Object.freeze(FEET[b.feet](c.accent, c.body)),
      hand: Object.freeze(HANDS[b.hands](c.body, c.body)),
      leg: b.leg,
      arm: b.arm,
    });
  };
})(window.AR = window.AR || {});
