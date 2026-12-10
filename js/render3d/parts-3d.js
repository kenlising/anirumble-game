// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of each body part (the 2D ones are in js/animals/parts.js, with
// the same names, so fusions borrow them the same way). Each is
// (c) -> shapes (js/render3d/shapes-3d.js), where c is the colours of the
// animal the part came from. Parts on the head move with it; tails and
// wings have their own "bones" so they can wag and flap.
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, fin, onHead, at2d, pair, bodySurfaceZ, OUTLINE, WHITE, RIG } = AR.shapes3d;
  const { surface, eye, onSurface, outward } = AR.faceKit3d;
  const BODY = surface([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz]);
  // A flat patch lying on the body's skin, in direction dir from its middle.
  const BELLY = surface([RIG.body.x + 14, RIG.body.y - 6, 0], [22, 30, 25]);
  const onBody = (dir, r, color, s = BODY) => ball(onSurface(s, dir, -0.6), r, color, { face: outward(s, dir), ink: false });

  // A part whose shapes all hang off `bone` (unless a shape says otherwise).
  AR.part3d = (bone, build) => (c) => Object.freeze(build(c).map((s) => (s.bone ? s : Object.freeze({ ...s, bone }))));
  const P = AR.part3d;

  // Feathers or fur fanned out behind (the chicken's and flamingo's tails): 2D angles, y up.
  const fan = (x, y, r, rots, color) => rots.map((rot) => ball(at2d(x, y), r, color, { rot: [0, 0, -rot] }));

  AR.PARTS_3D = Object.freeze({
    // --- Pig ---
    curlyTail: P('tail', (c) => [ring(at2d(-40, -62), 9, 2.6, [0, 0, 1], c.accent)]),
    pigEars: P('head', (c) => pair((s) => [cone(onHead(-4, -22, s * 13), 9, 22, [-0.25, 1, s * 0.45], c.accent)])),
    snout: P('head', (c) => [
      ball(onHead(27, 10), [8, 10, 12], c.accent),
      ...pair((s) => [ball(onHead(34, 10, s * 4), 2.6, OUTLINE)]),
    ]),

    // --- Chicken ---
    tailFeathers: P('tail', (c) => fan(-40, -88, [9, 24, 5], [-0.9, -0.5, -0.1], c.body)),
    comb: P('head', (c) => [[-10, 28, 9], [2, 34, 10], [14, 28, 8]].map(([dx, dy, r]) => ball(onHead(dx, -dy), [r, r, 5], c.detail))),
    wings: (c) => Object.freeze(pair((s) => [
      ball([-24, 122, s * 30], [15, 32, 5], c.belly, { rot: [s * 0.25, 0, 0.45], bone: s > 0 ? 'wingNear' : 'wingFar' }),
    ])),
    beak: P('head', (c) => [cone(onHead(22, 4), 7, 24, [1, -0.15, 0], c.accent)]),
    wattle: P('head', (c) => [ball(onHead(25, 19), [5, 8, 5], c.detail)]),

    // --- Lion ---
    lionTail: P('tail', (c) => [tube([at2d(-28, -50), at2d(-60, -48), at2d(-62, -86)], 3, c.body), ball(at2d(-62, -90), [9, 11, 9], c.accent)]),
    // A shaggy ring of pointed tufts around the face (as in 2D), on a round mane.
    mane: P('head', (c) => [
      ball(onHead(-8, 0), [24, 42, 40], c.accent),
      ...Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const [y, z] = [Math.cos(a), Math.sin(a)];
        return cone(onHead(-10, -y * 34, z * 32), 11, 20, [-0.35, y, z], c.accent);
      }),
    ]),
    catEars: P('head', (c) => pair((s) => [ball(onHead(-4, -26, s * 14), [8, 10, 5], c.body)])),

    // --- Turtle ---
    turtleTail: P('tail', (c) => [cone(at2d(-28, -40), 5, 22, [-1, 0.1, 0], c.body)]),
    shell: P('body', (c) => [
      ball(at2d(-18, -78), [30, 46, 36], c.accent),
      ...pair((s) => [[-28, -96], [-28, -60], [-6, -100], [-6, -56]].map(([x, y]) => ball([x, -y, bodySurfaceZ(x, -y, s) + s * 10], [7, 9, 3], c.detail))),
    ]),

    // --- Snake ---
    // Scales: a row of diamond saddles down its back and sides, each ringed
    // in a darker edge (like a python's), and pale plates down the belly.
    stripes: P('body', (c) => [
      ...[0.6, 0.2, -0.2, -0.6].flatMap((y, row) => [-1, -0.4, 0.4, 1].flatMap((z) => {
        const dir = [-0.45 + (row % 2) * 0.15, y, z];
        return [onBody(dir, [12, 9, 1], c.detail), onBody(dir.map((v, i) => (i === 0 ? v - 0.03 : v)), [8, 5.5, 1.2], c.accent)];
      })),
      ...[-0.6, -0.3, 0, 0.3, 0.6].flatMap((y) => [-1, 1].map((s) => onBody([0.8, y, s * 0.5], [9, 1.3, 1],
        AR.color.adjust(c.belly, (h) => ({ ...h, l: h.l * 0.82 })), BELLY))),
    ]),
    // A cobra's hood: spread wide behind the head, pale inside, with two eye spots on the back.
    hood: P('head', (c) => [
      ball(onHead(-12, 4), [9, 40, 38], c.body),
      ball(onHead(-6, 8), [6, 32, 30], c.belly),
      ...pair((s) => [ball(onHead(-21, -2, s * 16), [2, 7, 6], c.accent, { ink: false })]),
    ]),
    // A snake's long, flat head: the jaw and nose stretched forward.
    snakeSnout: P('head', (c) => [
      ball(onHead(20, 8), [22, 12, 20], c.body),
      ball(onHead(22, 14), [18, 6, 16], c.belly),
      ...pair((s) => [ball(onHead(38, 4, s * 6), 1.8, OUTLINE)]),
    ]),
    fangs: P('head', () => pair((s) => [cone(onHead(30, 14, s * 7), 2.5, 11, [0, -1, 0], WHITE)])),
    tongue: P('head', (c) => [
      tube([onHead(36, 11), onHead(54, 11)], 1.4, c.detail, { show: 'tongue' }),
      ...pair((s) => [tube([onHead(54, 11), onHead(62, 11 - s * 6, s * 3)], 1.2, c.detail, { show: 'tongue' })]),
    ]),

    // --- Shark ---
    sharkTail: P('tail', (c) => [fin([[-28, 52], [-66, 86], [-54, 52], [-66, 20]], 0, 7, c.accent)]),
    dorsalFin: P('body', (c) => [fin([[-26, 96], [-44, 150], [0, 110]], 0, 7, c.accent)]),
    teeth: P('head', () => pair((s) => [6, 14, 22].map((dx) => cone(onHead(dx, 12, s * 13), 2.4, 8, [0, -1, 0], WHITE)))),

    // --- Frog ---
    frogSpots: P('body', (c) => pair((s) => [[-18, 96, 7], [6, 52, 6], [-22, 58, 5], [12, 94, 5]]
      .map(([x, y, r]) => ball([x, y, bodySurfaceZ(x, y, s)], [r, r, 2.5], c.accent)))),
    // Bulging golden eyes on top of the head, with a sideways bar pupil (like a real frog's).
    bigEyes: P('head', (c) => pair((s) => {
      const bulge = surface(onHead(2, -24, s * 12), 13);
      return [ball(bulge.at, 13, c.body), ...eye(bulge, [0.5, 0.25, 0.83 * s], 'bar', 1.3)];
    })),
    wideMouth: P('head', () => [tube([onHead(18, 10, 22), onHead(29, 6, 10), onHead(31, 6, 0), onHead(29, 6, -10), onHead(18, 10, -22)], 1.5, OUTLINE)]),

    // --- Porcupine ---
    quills: P('body', (c) => Array.from({ length: 11 }, (_, i) => {
      const a = Math.PI * (0.55 + i * 0.075); // fanned over the back
      const z = ((i % 3) - 1) * 11;
      const dir = [Math.cos(a), Math.sin(a), z / 40];
      return cone([-4 + dir[0] * 30, 92 + dir[1] * 30, z], 4.5, 40, dir, i % 2 ? c.accent : c.belly);
    })),
    nose: P('head', (c) => [ball(onHead(29, 4), [7, 6, 6], c.detail)]),

    // --- Elephant ---
    elephantTail: P('tail', (c) => [tube([at2d(-30, -56), at2d(-50, -28)], 2.6, c.body), ball(at2d(-52, -24), [5, 8, 5], c.accent)]),
    elephantEars: P('head', (c) => pair((s) => [
      ball(onHead(-14, -4, s * 26), [24, 32, 4], c.body, { rot: [0, s * 0.35, 0] }),
      ball(onHead(-14, -4, s * 29), [16, 22, 2], c.accent, { rot: [0, s * 0.35, 0] }),
    ])),
    trunk: P('head', (c) => [
      tube([onHead(22, 4), onHead(44, 8), onHead(50, 26), onHead(47, 42)], 7, c.body),
      ball(onHead(48, 46), [8, 5, 8], c.belly),
    ]),
    tusks: P('head', (c) => pair((s) => [cone(onHead(18, 14, s * 10), 3.5, 24, [0.7, -0.6, 0], c.detail)])),

    // --- Flamingo ---
    flamingoTail: P('tail', (c) => fan(-38, -80, [7, 20, 4], [-1.1, -0.8, -0.5], c.body)),
    bentBeak: P('head', (c) => [
      cone(onHead(22, 2), 8, 24, [1, -0.2, 0], c.detail),
      cone(onHead(42, 6), 5, 18, [0.2, -1, 0], c.accent),
    ]),
  });
})(window.AR = window.AR || {});
