// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Chinese zodiac animals' parts (the 2D ones are in
// js/animals/zodiac-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, box, onHead, at2d, pair, band, swing, maneLocks, OUTLINE, WHITE } = AR.shapes3d;
  const { surface, eyes, smile } = AR.faceKit3d;
  const P = AR.part3d;

  const nostrils = (dx, dy) => pair((s) => [ball(onHead(dx, dy, s * 5), 2.5, OUTLINE)]);
  // A tail hanging from the rump with a tuft on the end (the ox's).
  const tuft = (c) => [tube([at2d(-30, -52), at2d(-50, -36), at2d(-56, -24)], 3, c.body), ball(at2d(-58, -20), [8, 12, 8], c.accent)];

  const ZODIAC = {
    // --- Rat ---
    // Big round ears, pink inside, standing up and out.
    roundEars: P('head', (c) => pair((s) => swing('ear', onHead(-2, -22, s * 14), [
      ball(onHead(-2, -32, s * 18), [17, 17, 4], c.body, { rot: [0, s * 0.3, 0] }),
      ball(onHead(-1, -32, s * 21), [10, 10, 2], c.accent, { rot: [0, s * 0.3, 0] }),
    ], s, 0.7))),
    whiskers: P('head', (c) => [
      ball(onHead(30, 6), 5, c.accent),
      ...pair((s) => swing('whisker', onHead(24, 8, s * 10), [-6, 1, 8].map((dy) =>
        tube([onHead(22, 8, s * 10), onHead(40, (dy + 8) / 2, s * 18), onHead(54, dy, s * 24)], 0.9, c.detail)), s)),
    ]),
    ratTail: P('tail', (c) => [
      tube([at2d(-30, -44), at2d(-62, -40), at2d(-70, -16), at2d(-96, -14)], 2.6, c.accent),
      tube([at2d(-96, -14), at2d(-112, -26)], 1.6, c.accent),
    ]),

    // --- Ox ---
    oxHorns: P('head', (c) => pair((s) => [tube([onHead(0, -22, s * 14), onHead(0, -28, s * 40), onHead(4, -60, s * 38)], 4.5, c.accent)])),
    noseRing: P('head', (c) => [ball(onHead(24, 10), [15, 12, 13], c.belly), ...nostrils(36, 8), ring(onHead(34, 21), 6, 1.8, [0, 0, 1], c.detail)]),
    tuftTail: P('tail', tuft),

    // --- Tiger ---
    // Bold dark stripes round the body, alternately tilted, two of them doubled up.
    tigerStripes: P('body', (c) => [
      ...[40, 58, 76, 94, 110].map((y, i) => band(y, 3.6, c.accent, i % 2 ? 0.3 : -0.3)),
      ...[49, 85].map((y) => band(y, 2.4, c.accent, 0.05)),
    ]),
    tigerMuzzle: P('head', (c) => [ball(onHead(21, 11), [14, 10, 13], c.belly), ball(onHead(32, 3), [4, 3, 4], c.accent)]),
    tigerTail: P('tail', (c) => [
      tube([at2d(-28, -50), at2d(-62, -46), at2d(-68, -94)], 4, c.body),
      ...[[-50, -48], [-64, -62], [-67, -80]].map(([x, y]) => ring(at2d(x, y), 4.2, 1.4, [1, 0.3, 0], c.accent)),
      ball(at2d(-68, -98), [6, 8, 6], c.accent),
    ]),

    // --- Rabbit ---
    // Long ears, standing tall, pink inside.
    longEars: P('head', (c) => pair((s) => swing('ear', onHead(2, -26, s * 11), [
      ball(onHead(2, -62, s * 11), [10, 36, 6], c.body, { rot: [s * -0.15, 0, -0.1] }),
      ball(onHead(4, -60, s * 15), [6, 26, 2], c.accent, { rot: [s * -0.15, 0, -0.1] }),
    ], s))),
    buckTeeth: P('head', (c) => [ball(onHead(28, 4), 5, c.accent), box(onHead(25, 19), [3, 11, 9], WHITE)]),
    puffTail: P('tail', (c) => [ball(at2d(-38, -50), 15, c.belly), ball(at2d(-46, -54, 4), 8, c.belly)]),

    // --- Dragon ---
    // Branching antlers, three tines each.
    antlers: P('head', (c) => pair((s) => [
      tube([onHead(-4, -24, s * 10), onHead(-10, -46, s * 14), onHead(-18, -70, s * 16)], 3.2, c.detail),
      tube([onHead(-9, -42, s * 13), onHead(-28, -52, s * 20)], 2.4, c.detail),
      tube([onHead(-14, -58, s * 15), onHead(-4, -72, s * 17)], 2.2, c.detail),
    ])),
    // Long whiskers trailing from the nose, flowing back in the wind.
    dragonWhiskers: P('head', (c) => pair((s) => swing('whisker', onHead(26, 6, s * 8), [
      tube([onHead(26, 6, s * 8), onHead(50, 2, s * 20), onHead(62, 26, s * 26), onHead(54, 46, s * 28)], 1.8, c.detail),
    ], s))),
    dragonSpines: P('body', (c) => [[-24, 116], [-32, 96], [-36, 74], [-34, 52], [-28, 32]].map(([x, y], i) =>
      cone([x + 4, y, 0], 9 - i * 0.6, 26 - i * 2, [-1, 0.25, 0], c.accent))),

    // --- Horse ---
    horseMane: P('head', (c) => [
      ...pair((s) => swing('ear', onHead(2, -22, s * 10), [cone(onHead(2, -22, s * 10), 6, 24, [0.1, 1, s * 0.2], c.body)], s, 0.6)),
      ...maneLocks([c.accent, c.accent]),
    ]),
    longMuzzle: P('head', (c) => [
      ball(onHead(20, -12), [4, 12, 6], c.detail), // blaze
      ball(onHead(27, 10), [18, 13, 14], c.belly),
      ...nostrils(38, 8),
    ]),
    // A long flowing tail: three strands, fanned.
    horseTail: P('tail', (c) => [-6, 0, 6].map((z, i) =>
      tube([at2d(-30, -64), at2d(-60 - i * 2, -62 + i * 4, z), at2d(-66 + i * 4, -18 + i * 6, z * 1.5)], 5 - Math.abs(z) / 4, c.accent))),

    // --- Goat ---
    // Horns sweeping up and back from the crown, curling down at the ends.
    curledHorns: P('head', (c) => pair((s) => [
      tube([onHead(-2, -24, s * 12), onHead(-16, -48, s * 18), onHead(-36, -44, s * 24), onHead(-42, -22, s * 26), onHead(-30, -10, s * 26)], 5.5, c.accent),
      ...[[-10, -40], [-24, -50], [-38, -36]].map(([dx, dy], i) => ring(onHead(dx, dy, s * (16 + i * 4)), 5.6, 1.2, [1, i === 1 ? 0 : 0.8, 0], c.detail)),
    ])),
    // A long pointed beard.
    goatBeard: P('head', (c) => swing('hair', onHead(20, 16), [
      cone(onHead(18, 18), 8, 34, [-0.15, -1, 0], c.detail),
      cone(onHead(24, 16), 5, 24, [0.1, -1, 0], c.detail),
    ])),
    goatTail: P('tail', (c) => [cone(at2d(-28, -80), 6, 22, [-0.6, 0.8, 0], c.body)]),

    // --- Monkey ---
    monkeyEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, 0, s * 26), [
      ball(onHead(-4, 0, s * 31), [13, 13, 4], c.body),
      ball(onHead(-4, 0, s * 33), [7, 7, 2], c.belly),
    ], s, 0.5))),
    // A pale face patch with its own eyes and smile on it.
    monkeyFace: P('head', (c) => {
      const patch = surface(onHead(22, 4), [12, 19, 15]);
      return [ball(patch.at, patch.r, c.belly), ...eyes(patch, { dir: [0.6, 0.35, 0.72], size: 0.85 }), ...smile(patch, { y: -0.5, width: 0.35 })];
    }),
    // A long tail curling up behind like a question mark.
    monkeyTail: P('tail', (c) => [
      tube([at2d(-30, -48), at2d(-62, -52), at2d(-82, -86), at2d(-80, -124), at2d(-58, -140), at2d(-46, -124)], 4, c.body),
      ball(at2d(-48, -122), 5, c.body),
    ]),

    // --- Dog ---
    // Long floppy ears hanging down the sides of the head.
    floppyEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, -18, s * 22), [
      ball(onHead(-6, 4, s * 30), [12, 27, 5], c.accent, { rot: [0, 0, 0.25] }),
    ], s))),
    dogSnout: P('head', (c) => [ball(onHead(24, 10), [15, 11, 13], c.belly), ball(onHead(37, 6), [6, 5, 6], c.detail)]),
    waggyTail: P('wag', (c) => [ball(at2d(-38, -78), [7, 22, 7], c.body, { rot: [0, 0, 0.9] }), ball(at2d(-50, -92), [5, 8, 5], c.belly, { rot: [0, 0, 0.9] })]),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, ZODIAC);
})(window.AR = window.AR || {});
