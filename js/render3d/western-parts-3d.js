// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of the Western zodiac animals' parts (the 2D ones are in
// js/animals/western-parts.js; how 3D parts work: js/render3d/parts-3d.js).
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, fin, onHead, onHeadSkin, at2d, pair, band, swing, backFin, sideFins, maneLocks, darker, line, dot, RIG, OUTLINE } = AR.shapes3d;
  const P = AR.part3d;
  const { surface, eye } = AR.faceKit3d;

  // Nostrils on a muzzle (two dark dots), dx forward and dy down from the head's centre.
  const nostrils = (dx, dy) => pair((s) => [ball(onHead(dx, dy, s * 5), 2.5, OUTLINE)]);
  // A horse-like ear on each side.
  const ears = (c) => pair((s) => swing('ear', onHead(2, -22, s * 10), [cone(onHead(2, -22, s * 10), 6, 24, [0.1, 1, s * 0.2], c.body)], s, 0.6));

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
    // Heavy horns curling round in a spiral by each ear, ridged.
    ramHorns: P('head', (c) => pair((s) => [
      ring(onHead(-12, -2, s * 25), 17, 5.5, [0, 0, 1], c.accent),
      ring(onHead(-12, -2, s * 29), 7, 3.6, [0, 0, 1], c.accent),
      ...[0.6, 1.6, 2.6].map((a) => ring(onHead(-12 + Math.cos(a) * 17, -2 - Math.sin(a) * 17, s * 25), 5.8, 1.2, [-Math.sin(a), -Math.cos(a), 0], c.detail)),
    ])),
    ramFace: P('head', (c) => [ball(onHead(22, 10), [13, 12, 12], c.accent), ...nostrils(33, 8)]),

    // --- Parrot (Gemini) ---
    // Long, bright tail feathers.
    parrotTail: P('tail', (c) => [
      ball(at2d(-46, -36), [9, 42, 5], c.accent, { rot: [0, 0, -0.6] }),
      ball(at2d(-40, -36, 4), [8, 36, 5], c.body, { rot: [0, 0, -0.4] }),
      ball(at2d(-48, -44, -4), [7, 32, 4], c.belly, { rot: [0, 0, -0.8] }),
    ]),
    crest: P('head', (c) => swing('hair', onHead(-4, -30), [[-18, -0.8], [-10, -0.5], [-1, -0.25], [8, 0]].map(([dx, rot]) =>
      ball(onHead(dx, -38), [6, 18, 4], c.belly, { rot: [0, 0, -rot] })))),
    // A big hooked beak: the curved top half over a small lower jaw, set in
    // the bare band of skin (the cere) at its base, with the nostrils in it.
    hookBeak: P('head', (c) => [
      ball(onHead(17, -3), [6, 9, 11], c.belly),
      ...pair((s) => [dot(onHead(22, -6, s * 4), 1.2)]),
      ball(onHead(24, 2), [12, 11, 10], c.detail),
      cone(onHead(30, 2), 9, 22, [0.6, -1, 0], c.detail),
      ball(onHead(23, 14), [8, 5, 8], darker(c.detail, 0.75)),
    ]),

    // --- Crab (Cancer) ---
    crabLegs: P('body', (c) => pair((s) => [0, 14, 28].map((dy) =>
      tube([[-12, 84 - dy, s * 18], [-28, 96 - dy * 1.4, s * 44], [-34, 60 - dy * 1.4, s * 56]], 2.8, c.body)))),
    // A crab's wide, flat shell over its body, spiked round the front edge, knobbly on top.
    carapace: P('body', (c) => [
      ball([2, 100, 0], [52, 20, 46], c.accent),
      ...[-1.2, -0.7, -0.25, 0.25, 0.7, 1.2].map((a) => cone([2 + Math.cos(a) * 49, 100, Math.sin(a) * 43], 5, 14, [Math.cos(a), 0.2, Math.sin(a)], c.accent)),
      ...[[-14, 112, 12], [6, 116, -8], [20, 110, 16], [-6, 114, -20]].map(([x, y, z]) => ball([x, y, z], [6, 3, 6], c.accent)),
    ]),
    // Bead eyes on little stalks (instead of eyes on the head), bobbing like antennae.
    eyeStalks: P('head', (c) => pair((s) => {
      const tip = surface(onHead(8, -56, s * 13), 7);
      return swing('antenna', onHead(8, -22, s * 8), [
        tube([onHead(8, -22, s * 8), onHead(8, -50, s * 13)], 2.8, c.body), ball(tip.at, 7, c.body), ...eye(tip, [0.6, 0.35, 0.72 * s], 'bead', 0.9),
      ], s);
    })),
    // Big pincers: two halves, open, on a thick wrist.
    pincers: P('body', (c) => pair((s) => [
      ball([56, 88, s * 22], [19, 10, 10], c.body, { rot: [0, 0, -0.35] }),
      ball([56, 110, s * 22], [21, 13, 11], c.body, { rot: [0, 0, 0.35] }),
      ball([40, 98, s * 21], 10, c.accent),
    ])),

    // --- Unicorn (Virgo) ---
    unicornTail: P('tail', (c) => [
      tube([at2d(-30, -64), at2d(-62, -60), at2d(-64, -14)], 5, c.accent),
      tube([at2d(-34, -64, 4), at2d(-58, -58, 4), at2d(-60, -22, 4)], 2.4, c.detail),
      tube([at2d(-34, -64, -4), at2d(-66, -54, -4), at2d(-72, -20, -4)], 3, c.accent),
    ]),
    unicornMane: P('head', (c) => [...ears(c), ...maneLocks([c.accent, c.detail])]),
    // A long spiral horn.
    unicornHorn: P('head', (c) => {
      const dir = [0.4, 1, 0];
      const len = Math.hypot(...dir);
      const base = onHead(8, -26);
      return [
        cone(base, 8, 62, dir, c.detail),
        ...[0.15, 0.35, 0.55].map((t, i) => ring(base.map((v, k) => v + (dir[k] / len) * 62 * t), 7 * (1 - t) + 0.6, 1, [dir[0], dir[1], 0.3 * (i % 2 ? 1 : -1)], c.accent)),
      ];
    }),
    unicornMuzzle: P('head', (c) => [ball(onHead(24, 10), [16, 12, 13], c.belly), ...nostrils(36, 8)]),

    // --- Wolf (Libra) ---
    // Tall pointed ears, standing clear of the head (and of any mane).
    wolfEars: P('head', (c) => pair((s) => swing('ear', onHead(0, -22, s * 13), [
      cone(onHead(0, -22, s * 13), 11, 42, [-0.05, 1, s * 0.15], c.body),
      cone(onHead(3, -24, s * 15), 5.5, 26, [-0.05, 1, s * 0.15], c.belly),
    ], s, 0.7))),
    // A long tapering snout with a dark nose and a lip line, and a thick ruff
    // of fur fanning back from the cheeks.
    wolfSnout: P('head', (c) => [
      cone(onHead(14, 9), 13, 34, [1, -0.06, 0], c.belly),
      ball(onHead(24, 10), [16, 10, 12], c.belly),
      ball(onHead(46, 7), [6, 5, 6], c.detail),
      ...pair((s) => [
        line([onHead(46, 13), onHead(38, 15, s * 5), onHead(24, 16, s * 10)]),
        ...[[-6, 10, -0.4], [-2, 20, -0.9], [-10, 0, 0.1]].map(([dx, dy, up]) =>
          cone(onHead(dx, dy, s * 23), 9, 13, [-0.7, up, s * 0.6], c.body)),
      ]),
    ]),
    // A big bushy tail with a pale tip.
    wolfTail: P('tail', (c) => [
      ball(at2d(-48, -60), [15, 36, 14], c.body, { rot: [0, 0, 0.9] }),
      ball(at2d(-70, -40), [9, 14, 9], c.belly, { rot: [0, 0, 0.9] }),
    ]),

    // --- Scorpion (Scorpio) ---
    stingerTail: P('tail', (c) => [
      tube([at2d(-30, -60), at2d(-72, -96), at2d(-68, -168), at2d(-22, -190)], 8, c.body),
      ...[[-54, -86], [-64, -122], [-56, -156], [-32, -180]].map(([x, y]) => ring(at2d(x, y), 8.5, 1.4, [1, 0.6, 0], c.accent)),
      cone(at2d(-10, -188), 6, 28, [1, 0.1, 0], c.accent),
    ]),
    armorBands: P('body', (c) => [40, 60, 80, 100].map((y) => band(y, 1.8, c.accent, -0.05))),
    scorpionClaws: P('body', (c) => pair((s) => [[46, 112], [56, 84]].map(([x, y]) => ball([x, y, s * 20], [14, 10, 10], c.body)))),

    // --- Dolphin (Aquarius) ---
    dolphinTail: P('tail', (c) => [
      tube([at2d(-28, -60), at2d(-52, -62), at2d(-64, -36)], 6, c.body),
      fin([[-64, 36], [-92, 46], [-72, 30], [-86, 10], [-58, 26]], 0, 6, c.accent),
    ]),
    // A curved fin up from the back, behind the head.
    dolphinFin: P('body', (c) => [...backFin([[-12, 110], [-36, 138], [-62, 146], [-48, 120], [-36, 88]], c.accent), ...sideFins(c.accent)]),
    // A long beak, pale underneath, with the dolphin's curved smile along it, and a blowhole on top.
    dolphinBeak: P('head', (c) => [
      ball(onHead(34, 10), [16, 8, 9], c.body),
      ball(onHead(33, 14), [14, 4, 8], c.belly),
      line([onHead(48, 11), ...[[38, 13], [26, 11], [20, 8]].map(([dx, dy], i) => onHead(dx, dy, 7 + i * 2))]),
      line([onHead(48, 11), ...[[38, 13], [26, 11], [20, 8]].map(([dx, dy], i) => onHead(dx, dy, -7 - i * 2))]),
      ball(onHead(-2, -28), 3, c.accent),
    ]),

    // --- Fish (Pisces) ---
    fishTail: P('tail', (c) => [fin([[-28, 72], [-84, 114], [-64, 72], [-84, 30]], 0, 6, c.accent)]),
    // A spiky fan of a fin along the back.
    fishFin: P('body', (c) => [...backFin([[-10, 112], [-24, 148], [-34, 130], [-46, 150], [-50, 122], [-64, 132], [-50, 104], [-36, 86]], c.accent), ...sideFins(c.accent)]),
    // Pouting lips (upper and lower), and a curved gill cover on each cheek.
    fishLips: P('head', (c) => [
      ball(onHead(29, 9), [7, 4.5, 9], c.accent),
      ball(onHead(28, 15), [7, 4.5, 8], darker(c.accent, 0.85)),
      ...pair((s) => [-2, -9].map((dx, i) =>
        tube([[2, -16], [-5, 0], [2, 16]].map(([x, y]) => onHeadSkin(dx + x, y * (1 - i * 0.15), s)), 2.6 - i * 0.8, darker(c.accent, 0.7), { ink: false }))),
    ]),
  };

  AR.PARTS_3D = AR.addParts(AR.PARTS_3D, WESTERN);
})(window.AR = window.AR || {});
