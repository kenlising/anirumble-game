// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Chinese zodiac animals' parts (the 2D ones are in
// js/animals/zodiac-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, box, onHead, at2d, pair, band, OUTLINE, WHITE } = AR.shapes3d;
  const { surface, eyes, smile } = AR.faceKit3d;
  const P = AR.part3d;

  const nostrils = (dx, dy) => pair((s) => [ball(onHead(dx, dy, s * 5), 2.5, OUTLINE)]);
  // A tail hanging from the rump with a tuft on the end (the ox's).
  const tuft = (c) => [tube([at2d(-30, -52), at2d(-54, -26)], 2.6, c.body), ball(at2d(-56, -22), [7, 10, 7], c.accent)];

  const ZODIAC = {
    // --- Rat ---
    roundEars: P('head', (c) => pair((s) => [
      ball(onHead(-2, -28, s * 16), [14, 14, 4], c.body, { rot: [0, s * 0.3, 0] }),
      ball(onHead(-1, -28, s * 19), [8, 8, 2], c.accent, { rot: [0, s * 0.3, 0] }),
    ])),
    whiskers: P('head', (c) => [
      ball(onHead(30, 6), 5, c.accent),
      ...pair((s) => [-4, 2, 8].map((dy) => tube([onHead(22, 8, s * 10), onHead(48, dy, s * 22)], 0.8, c.detail))),
    ]),
    ratTail: P('tail', (c) => [tube([at2d(-30, -44), at2d(-62, -38), at2d(-64, -12), at2d(-92, -18)], 2, c.accent)]),

    // --- Ox ---
    oxHorns: P('head', (c) => pair((s) => [tube([onHead(0, -22, s * 14), onHead(0, -28, s * 38), onHead(4, -58, s * 36)], 3.5, c.accent)])),
    noseRing: P('head', (c) => [ball(onHead(24, 10), [15, 12, 13], c.belly), ring(onHead(34, 21), 6, 1.5, [0, 0, 1], c.detail)]),
    tuftTail: P('tail', tuft),

    // --- Tiger ---
    tigerStripes: P('body', (c) => [46, 64, 84, 102].map((y, i) => band(y, 2.4, c.accent, i % 2 ? 0.3 : -0.3))),
    tigerMuzzle: P('head', (c) => [ball(onHead(21, 11), [14, 10, 13], c.belly), ball(onHead(32, 3), [4, 3, 4], c.accent)]),
    tigerTail: P('tail', (c) => [tube([at2d(-28, -50), at2d(-62, -46), at2d(-66, -92)], 3.5, c.body), ball(at2d(-66, -94), [6, 8, 6], c.accent)]),

    // --- Rabbit ---
    longEars: P('head', (c) => pair((s) => [
      ball(onHead(2, -58, s * 10), [9, 32, 6], c.body, { rot: [s * -0.15, 0, -0.1] }),
      ball(onHead(4, -56, s * 14), [5, 22, 2], c.accent, { rot: [s * -0.15, 0, -0.1] }),
    ])),
    buckTeeth: P('head', (c) => [ball(onHead(28, 4), 5, c.accent), box(onHead(25, 19), [3, 10, 8], WHITE)]),
    puffTail: P('tail', (c) => [ball(at2d(-36, -50), 13, c.belly)]),

    // --- Dragon ---
    antlers: P('head', (c) => pair((s) => [
      tube([onHead(-4, -24, s * 10), onHead(-12, -60, s * 14)], 2.5, c.detail),
      tube([onHead(-8, -44, s * 12), onHead(-24, -52, s * 18)], 2, c.detail),
    ])),
    dragonWhiskers: P('head', (c) => pair((s) => [tube([onHead(26, 6, s * 8), onHead(50, 2, s * 20), onHead(60, 30, s * 24)], 1.5, c.detail)])),
    dragonSpines: P('body', (c) => [[-26, 112], [-34, 90], [-36, 66], [-30, 42]].map(([x, y]) => cone([x + 4, y, 0], 8, 22, [-1, 0.2, 0], c.accent))),

    // --- Horse ---
    horseMane: P('head', (c) => [
      ...pair((s) => [cone(onHead(2, -22, s * 10), 6, 22, [0.1, 1, s * 0.2], c.body)]),
      ...Array.from({ length: 4 }, (_, i) => ball(onHead(-24 + i * 2, -16 + i * 15), [10, 14, 10], c.accent)),
    ]),
    longMuzzle: P('head', (c) => [
      ball(onHead(20, -12), [4, 12, 6], c.detail), // blaze
      ball(onHead(27, 10), [18, 13, 14], c.belly),
      ...nostrils(38, 8),
    ]),
    horseTail: P('tail', (c) => [tube([at2d(-30, -64), at2d(-62, -62), at2d(-64, -16)], 5, c.accent)]),

    // --- Goat ---
    curledHorns: P('head', (c) => pair((s) => [ring(onHead(-6, -16, s * 22), 13, 4, [0, 0, 1], c.accent)])),
    goatBeard: P('head', (c) => [cone(onHead(20, 18), 6, 26, [0, -1, 0], c.detail)]),
    goatTail: P('tail', (c) => [cone(at2d(-28, -80), 5, 20, [-0.6, 0.8, 0], c.body)]),

    // --- Monkey ---
    monkeyEars: P('head', (c) => pair((s) => [
      ball(onHead(-4, 0, s * 30), [12, 12, 4], c.body),
      ball(onHead(-4, 0, s * 32), [6, 6, 2], c.belly),
    ])),
    // A pale face patch with its own eyes and smile on it.
    monkeyFace: P('head', (c) => {
      const patch = surface(onHead(22, 4), [12, 19, 15]);
      return [ball(patch.at, patch.r, c.belly), ...eyes(patch, { dir: [0.6, 0.35, 0.72], size: 0.85 }), ...smile(patch, { y: -0.5, width: 0.35 })];
    }),
    monkeyTail: P('tail', (c) => [tube([at2d(-30, -48), at2d(-70, -44), at2d(-80, -100), at2d(-56, -110)], 3, c.body)]),

    // --- Dog ---
    floppyEars: P('head', (c) => pair((s) => [ball(onHead(-6, 4, s * 28), [9, 22, 4], c.accent, { rot: [0, 0, 0.25] })])),
    dogSnout: P('head', (c) => [ball(onHead(24, 10), [15, 11, 13], c.belly), ball(onHead(37, 6), [6, 5, 6], c.detail)]),
    waggyTail: P('wag', (c) => [ball(at2d(-36, -76), [6, 18, 6], c.body, { rot: [0, 0, 0.9] })]),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, ZODIAC);
})(window.AR = window.AR || {});
