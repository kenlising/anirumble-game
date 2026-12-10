// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Western zodiac animals' parts (the 2D ones are in
// js/animals/western-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, fin, onHead, at2d, pair, band, RIG, OUTLINE } = AR.shapes3d;
  const P = AR.part3d;
  const { surface, eye } = AR.faceKit3d;

  // Nostrils on a muzzle (two dark dots), dx forward and dy down from the head's centre.
  const nostrils = (dx, dy) => pair((s) => [ball(onHead(dx, dy, s * 5), 2.5, OUTLINE)]);
  // A horse-like ear on each side, and a mane down the back of the head.
  const ears = (c) => pair((s) => [cone(onHead(2, -22, s * 10), 6, 22, [0.1, 1, s * 0.2], c.body)]);
  const mane = (colors) => Array.from({ length: 4 }, (_, i) => ball(onHead(-24 + i * 2, -16 + i * 15), [10, 14, 10], colors[i % 2]));

  // Wool puffs spread over the body (a ring of them round the middle and over the top).
  const WOOL = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const up = i % 2 ? 0.45 : -0.1;
    return [Math.cos(a) * 30, RIG.body.y + up * 34, Math.sin(a) * 27];
  });

  const WESTERN = {
    // --- Ram (Aries) ---
    woolCoat: P('body', (c) => [
      ...WOOL.map((p) => ball(p, 13, c.body)),
      ball([RIG.body.x + 4, RIG.body.y - 2, 0], [26, 30, 26], c.belly),
      ...[-14, 0, 14].map((dx, i) => ball(onHead(dx - 4, -26, (i - 1) * 8), 11, c.body, { bone: 'head' })),
    ]),
    ramHorns: P('head', (c) => pair((s) => [
      ring(onHead(-12, -2, s * 24), 15, 4.5, [0, 0, 1], c.accent),
      ring(onHead(-12, -2, s * 27), 6, 3, [0, 0, 1], c.accent),
    ])),
    ramFace: P('head', (c) => [ball(onHead(22, 10), [13, 12, 12], c.accent), ...nostrils(33, 8)]),

    // --- Parrot (Gemini) ---
    parrotTail: P('tail', (c) => [
      ball(at2d(-44, -38), [8, 36, 5], c.accent, { rot: [0, 0, -0.55] }),
      ball(at2d(-36, -36, 4), [7, 30, 5], c.body, { rot: [0, 0, -0.35] }),
    ]),
    crest: P('head', (c) => [[-14, -0.7], [-6, -0.4], [4, -0.15]].map(([dx, rot]) => ball(onHead(dx, -36), [5, 15, 4], c.belly, { rot: [0, 0, -rot] }))),
    hookBeak: P('head', (c) => [cone(onHead(20, 0), 9, 24, [1, -0.55, 0], c.detail)]),

    // --- Crab (Cancer) ---
    crabLegs: P('body', (c) => pair((s) => [0, 14, 28].map((dy) =>
      tube([[-12, 84 - dy, s * 18], [-28, 96 - dy * 1.4, s * 44], [-34, 60 - dy * 1.4, s * 56]], 2.6, c.body)))),
    // Bead eyes on little stalks (instead of eyes on the head).
    eyeStalks: P('head', (c) => pair((s) => {
      const tip = surface(onHead(8, -54, s * 13), 6);
      return [tube([onHead(8, -22, s * 8), onHead(8, -50, s * 13)], 2.6, c.body), ball(tip.at, 6, c.body), ...eye(tip, [0.6, 0.35, 0.72 * s], 'bead', 0.85)];
    })),
    pincers: P('body', (c) => pair((s) => [
      ball([54, 90, s * 22], [17, 9, 9], c.body, { rot: [0, 0, -0.35] }),
      ball([54, 108, s * 22], [19, 12, 10], c.body, { rot: [0, 0, 0.35] }),
      ball([40, 98, s * 21], 9, c.accent),
    ])),

    // --- Unicorn (Virgo) ---
    unicornTail: P('tail', (c) => [
      tube([at2d(-30, -64), at2d(-62, -60), at2d(-64, -14)], 5, c.accent),
      tube([at2d(-34, -64, 4), at2d(-58, -58, 4), at2d(-60, -22, 4)], 2, c.detail),
    ]),
    unicornMane: P('head', (c) => [...ears(c), ...mane([c.accent, c.detail])]),
    unicornHorn: P('head', (c) => [cone(onHead(8, -26), 7, 56, [0.4, 1, 0], c.detail)]),
    unicornMuzzle: P('head', (c) => [ball(onHead(24, 10), [16, 12, 13], c.belly), ...nostrils(36, 8)]),

    // --- Wolf (Libra) ---
    wolfEars: P('head', (c) => pair((s) => [
      cone(onHead(-4, -20, s * 13), 10, 32, [0, 1, s * 0.15], c.body),
      cone(onHead(-1, -22, s * 15), 5, 20, [0, 1, s * 0.15], c.belly),
    ])),
    wolfSnout: P('head', (c) => [ball(onHead(30, 10), [18, 10, 11], c.belly), ball(onHead(46, 8), 5, c.detail)]),
    wolfTail: P('tail', (c) => [
      ball(at2d(-46, -60), [13, 32, 12], c.body, { rot: [0, 0, 0.9] }),
      ball(at2d(-64, -44), [8, 12, 8], c.belly, { rot: [0, 0, 0.9] }),
    ]),

    // --- Scorpion (Scorpio) ---
    stingerTail: P('tail', (c) => [
      tube([at2d(-30, -60), at2d(-72, -96), at2d(-68, -168), at2d(-22, -190)], 8, c.body),
      ...[[-54, -86], [-64, -122], [-56, -156], [-32, -180]].map(([x, y]) => ring(at2d(x, y), 8.5, 1.4, [1, 0.6, 0], c.accent)),
      cone(at2d(-10, -188), 6, 28, [1, 0.1, 0], c.accent),
    ]),
    armorBands: P('body', (c) => [40, 60, 80, 100].map((y) => band(y, 1.6, c.accent, -0.05))),
    scorpionClaws: P('body', (c) => pair((s) => [[46, 112], [56, 84]].map(([x, y]) => ball([x, y, s * 20], [13, 9, 9], c.body)))),

    // --- Dolphin (Aquarius) ---
    dolphinTail: P('tail', (c) => [
      tube([at2d(-28, -60), at2d(-52, -62), at2d(-64, -36)], 6, c.body),
      fin([[-64, 36], [-86, 44], [-70, 30], [-80, 14], [-58, 28]], 0, 6, c.accent),
    ]),
    dolphinFin: P('body', (c) => [fin([[-30, 96], [-40, 132], [-8, 110]], 0, 6, c.accent)]),
    dolphinBeak: P('head', (c) => [ball(onHead(34, 10), [16, 8, 9], c.body), ball(onHead(-2, -28), 3, c.accent)]),

    // --- Fish (Pisces) ---
    fishTail: P('tail', (c) => [fin([[-28, 72], [-76, 108], [-60, 72], [-76, 34]], 0, 6, c.accent)]),
    fishFin: P('body', (c) => [fin([[-32, 94], [-30, 128], [-4, 108]], 0, 6, c.accent)]),
    fishLips: P('head', (c) => [
      ball(onHead(29, 12), [7, 6, 8], c.accent),
      ...pair((s) => [ball(onHead(-8, 6, s * 27), [3, 11, 2], c.accent)]), // gills
    ]),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, WESTERN);
})(window.AR = window.AR || {});
