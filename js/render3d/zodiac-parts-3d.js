// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Chinese zodiac animals' parts (the 2D ones are in
// js/animals/zodiac-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, box, onHead, onHeadSkin, at2d, pair, band, swing, maneLocks, darker, line, dot, fluffy, bushy, hairTail, OUTLINE, WHITE } = AR.shapes3d;
  const { surface, eyes, smile } = AR.faceKit3d;
  const P = AR.part3d;

  // A tail hanging from the rump with a shaggy tuft of hair on the end (the ox's).
  const tuftedTail = (c) => [tube([at2d(-30, -52), at2d(-50, -36), at2d(-56, -26)], 3, c.body), ...fluffy(at2d(-58, -20), 8, c.accent, {}, 10)];

  const ZODIAC = {
    // --- Rat ---
    // Big round ears, pink inside, standing up and out.
    roundEars: P('head', (c) => pair((s) => swing('ear', onHead(-2, -22, s * 14), [
      ball(onHead(-2, -32, s * 18), [17, 17, 4], c.body, { rot: [0, s * 0.3, 0] }),
      ball(onHead(-1, -32, s * 21), [10, 10, 2], c.accent, { rot: [0, s * 0.3, 0] }),
    ], s, 0.7))),
    // A long pointed snout, with a pink nose on the tip.
    ratSnout: P('head', (c) => [
      cone(onHead(8, 4), 16, 40, [1, -0.15, 0], c.body),
      ball(onHead(10, 5), [14, 15, 17], c.body),
      ball(onHead(47, 10), 5.5, c.accent),
    ]),
    // Long whiskers fanning out from the snout.
    whiskers: P('head', (c) => pair((s) => swing('whisker', onHead(36, 8, s * 6), [-6, 1, 8].map((dy) =>
      tube([onHead(34, 8, s * 7), onHead(48, (dy + 8) / 2, s * 17), onHead(62, dy, s * 25)], 0.9, c.detail)), s))),
    ratTail: P('tail', (c) => [
      tube([at2d(-30, -44), at2d(-62, -40), at2d(-70, -16), at2d(-96, -14)], 2.6, c.accent),
      tube([at2d(-96, -14), at2d(-112, -26)], 1.6, c.accent),
    ]),

    // --- Ox ---
    // Thick horns out to the sides and up, ridged at the base, tapering to dark tips.
    oxHorns: P('head', (c) => pair((s) => [
      tube([onHead(0, -22, s * 14), onHead(0, -27, s * 30)], 6, c.accent),
      tube([onHead(0, -27, s * 30), onHead(1, -30, s * 40), onHead(4, -48, s * 40)], 4.4, c.accent),
      cone(onHead(4, -47, s * 40), 4.4, 15, [0.25, 1, -s * 0.1], darker(c.accent, 0.55)),
      ...[19, 24].map((z) => ring(onHead(0, -24.5, s * z), 6.2, 1.1, [0, 0.2, s], darker(c.accent, 0.8), { ink: false })),
    ])),
    // A broad muzzle with a wet, darker nose pad and wide nostrils, a ring through it.
    noseRing: P('head', (c) => [
      ball(onHead(24, 10), [16, 13, 14], c.belly),
      ball(onHead(34, 8), [8, 8, 11], darker(c.belly, 0.72)),
      ...pair((s) => [ball(onHead(41, 7, s * 5), [1.6, 2.6, 2.4], OUTLINE, { ink: false })]),
      ring(onHead(40, 18), 6, 1.8, [0, 0, 1], c.detail),
    ]),
    tuftTail: P('tail', tuftedTail),

    // --- Tiger ---
    // Bold dark stripes round the body, alternately tilted, two of them doubled up.
    tigerStripes: P('body', (c) => [
      ...[40, 58, 76, 94, 110].map((y, i) => band(y, 3.6, c.accent, i % 2 ? 0.3 : -0.3)),
      ...[49, 85].map((y) => band(y, 2.4, c.accent, 0.05)),
    ]),
    // A pale muzzle with whisker dots and a nose; dark stripes over the brow and down the cheeks.
    tigerMuzzle: P('head', (c) => [
      ball(onHead(21, 11), [14, 10, 13], c.belly),
      cone(onHead(33, 1), 5, 6, [0, -1, 0], c.accent, { seg: 3 }),
      ...pair((s) => [
        ...[[20, 10], [24, 13], [20, 15]].map(([dx, dy]) => ball(onHead(dx + 4, dy, s * 11), 1.1, OUTLINE, { ink: false })),
        ...[[[-4, -27], [-1, -21], [2, -15]], [[-14, -22], [-10, -17], [-6, -12]], [[-20, 4], [-13, 4], [-6, 2]], [[-18, 14], [-12, 12], [-6, 9]]]
          .map((pts) => tube(pts.map(([dx, dy]) => onHeadSkin(dx, dy, s)), 2, c.accent, { ink: false })),
      ]),
      tube([[-2, -29], [5, -27], [12, -28]].map(([dx, dy]) => onHeadSkin(dx, dy, 1)), 2, c.accent, { ink: false }),
    ]),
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
    buckTeeth: P('head', (c) => [
      ball(onHead(28, 4), 5, c.accent), box(onHead(25, 19), [3, 11, 9], WHITE),
      ...pair((s) => swing('whisker', onHead(28, 6, s * 6), [0, 7].map((dy) => tube([onHead(27, 6, s * 7), onHead(50, dy, s * 18)], 0.7, c.detail)), s)),
    ]),
    // A round powder-puff of a tail, all fluff.
    puffTail: P('tail', (c) => [...fluffy(at2d(-38, -50), 14, c.belly, {}, 18), ...fluffy(at2d(-47, -55, 4), 7, c.belly, {}, 8)]),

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
    // A long crocodile-like snout: bony brow ridges, flared nostrils on the
    // tip, a pale lower jaw with fangs.
    dragonSnout: P('head', (c) => [
      ball(onHead(30, 6), [28, 12, 17], c.body),
      ball(onHead(28, 16), [22, 6, 14], c.belly),
      ...pair((s) => [
        ball(onHead(52, 0, s * 6), [7, 6, 6], c.body),
        ball(onHead(57, 0, s * 6), 2, OUTLINE, { ink: false }),
        cone(onHead(40, 15, s * 9), 2.6, 9, [0, -1, 0], WHITE),
        ball(onHead(12, -15, s * 13), [11, 4, 6], c.accent, { rot: [0, 0, -0.15] }),
      ]),
    ]),
    // A flowing mane: flame-shaped tufts streaming back from the head, swaying.
    dragonMane: P('head', (c) => swing('hair', onHead(-20, 0), [[-18, -22, -2.5, 30], [-26, -6, -2.85, 34], [-26, 12, 2.95, 32], [-18, 28, 2.6, 26]]
      .flatMap(([dx, dy, a, len]) => [-1, 1].map((s) => cone(onHead(dx, dy, s * 10), 8, len, [Math.cos(a), -Math.sin(a), s * 0.3], c.accent))), 0, 0.5)),
    // A long tail sweeping back and up, ridged with spikes, ending in a tuft.
    dragonTail: P('tail', (c) => [
      tube([at2d(-24, -44), at2d(-60, -32), at2d(-88, -46), at2d(-96, -78)], 7, c.body),
      tube([at2d(-96, -78), at2d(-97, -92)], 4.5, c.body),
      ...[[-52, -38, -1.9], [-76, -42, -2.3], [-93, -64, -2.8]].map(([x, y, a]) => cone(at2d(x, y), 5, 16, [Math.cos(a), -Math.sin(a), 0], c.accent)),
      ...[-2.2, -1.6, -1.0].flatMap((a) => [-1, 1].map((s) => cone(at2d(-97, -92, s * 3), 5, 22, [Math.cos(a), -Math.sin(a), s * 0.2], c.accent))),
    ]),
    dragonSpines: P('body', (c) => [[-24, 116], [-32, 96], [-36, 74], [-34, 52], [-28, 32]].map(([x, y], i) =>
      cone([x + 4, y, 0], 9 - i * 0.6, 26 - i * 2, [-1, 0.25, 0], c.accent))),

    // --- Horse ---
    horseMane: P('head', (c) => [
      ...pair((s) => swing('ear', onHead(2, -22, s * 10), [cone(onHead(2, -22, s * 10), 6, 24, [0.1, 1, s * 0.2], c.body)], s, 0.6)),
      ...maneLocks([c.accent, c.accent]),
    ]),
    // A long face: a white blaze down the front, a long muzzle ending in a
    // soft darker nose with big nostrils, and the line of the mouth under it.
    longMuzzle: P('head', (c) => [
      ball(onHead(20, -12), [4, 12, 6], c.detail), // blaze
      ball(onHead(27, 8), [20, 13, 14], c.belly),
      ball(onHead(40, 10), [11, 12, 12], darker(c.belly, 0.85)),
      ...pair((s) => [ball(onHead(49, 6, s * 5), [1.6, 3, 2.4], OUTLINE, { ink: false })]),
      line([onHead(36, 19, 9), onHead(48, 17), onHead(36, 19, -9)], 1),
    ]),
    // A long flowing tail of many strands of hair, fanned.
    horseTail: P('tail', (c) => hairTail([-30, 64], 50, c.accent, darker(c.accent, 1.5))),

    // --- Goat ---
    // Horns sweeping up and back from the crown, curling down at the ends.
    curledHorns: P('head', (c) => pair((s) => [
      tube([onHead(-2, -24, s * 12), onHead(-16, -48, s * 18), onHead(-36, -44, s * 24), onHead(-42, -22, s * 26), onHead(-30, -10, s * 26)], 5.5, c.accent),
      ...[[-10, -40], [-24, -50], [-38, -36]].map(([dx, dy], i) => ring(onHead(dx, dy, s * (16 + i * 4)), 5.6, 1.2, [1, i === 1 ? 0 : 0.8, 0], c.detail)),
      // and a goat's ear sticking out sideways below each horn
      ...swing('ear', onHead(-4, -10, s * 24), [ball(onHead(-6, -8, s * 36), [7, 4, 14], c.body, { rot: [s * 0.3, 0, 0] })], s, 0.7),
    ])),
    // A narrow muzzle with slit nostrils, and a long pointed beard under the chin.
    goatBeard: P('head', (c) => [
      ball(onHead(24, 9), [13, 10, 11], c.body),
      ...pair((s) => [ball(onHead(36, 6, s * 4), [1.4, 2.6, 1.4], OUTLINE, { ink: false, rot: [0, 0, 0.5] })]),
      ...swing('hair', onHead(20, 16), [
        cone(onHead(18, 18), 8, 34, [-0.15, -1, 0], c.detail),
        cone(onHead(24, 16), 5, 24, [0.1, -1, 0], c.detail),
      ]),
    ]),
    // A short tail flicked up, shaggy at the end.
    goatTail: P('tail', (c) => [cone(at2d(-28, -78), 6, 14, [-0.6, 0.8, 0], c.body), ...fluffy(at2d(-38, -88), 6, c.body, {}, 8)]),

    // --- Monkey ---
    monkeyEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, 0, s * 26), [
      ball(onHead(-4, 0, s * 31), [13, 13, 4], c.body),
      ball(onHead(-4, 0, s * 33), [7, 7, 2], c.belly),
    ], s, 0.5))),
    // A pale face patch with its own eyes and smile on it.
    monkeyFace: P('head', (c) => {
      const patch = surface(onHead(22, 4), [12, 19, 15]);
      return [
        ball(patch.at, patch.r, c.belly), ...eyes(patch, { dir: [0.6, 0.35, 0.72], size: 0.85 }), ...smile(patch, { y: -0.5, width: 0.35 }),
        ball(onHead(26, -10), [6, 3, 16], darker(c.belly, 0.9)), // the brow ridge over the eyes
        ...pair((s) => [dot(onHead(33, 5, s * 3), 1.2)]), // nostrils
      ];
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
    // A muzzle with a big wet nose (nostrils and all), the mouth line, and loose jowls.
    dogSnout: P('head', (c) => [
      ball(onHead(26, 10), [18, 11, 13], c.belly),
      ball(onHead(42, 6), [7, 5.5, 7.5], c.detail),
      ...pair((s) => [
        dot(onHead(48, 7, s * 2.6), 1.2),
        line([onHead(43, 11), onHead(42, 18), onHead(32, 19, s * 9)]),
        ball(onHead(30, 19, s * 9), [8, 6, 5], c.belly), // a jowl
      ]),
    ]),
    // A furry tail held up (it wags), pale at the tip.
    waggyTail: P('wag', (c) => bushy([at2d(-30, -68), at2d(-40, -78), at2d(-49, -89), at2d(-57, -100), at2d(-63, -110)], [7, 8.5, 9, 8, 6.5], c.body, c.belly)),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, ZODIAC);
})(window.AR = window.AR || {});
