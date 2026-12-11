// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D look of each body part (the 2D ones are in js/animals/parts.js, with
// the same names, so fusions borrow them the same way). Each is
// (c) -> shapes (js/render3d/shapes-3d.js), where c is the colours of the
// animal the part came from. Parts on the head move with it; tails and
// wings have their own "bones" so they can wag and flap.
// Each part is made big and bold enough to read at a glance, even borrowed
// into a fusion: fins stand up behind the head, ears stand clear of manes.
// Loose parts (ears, whiskers, manes, combs, trunks, fins) are marked with
// swing (js/render3d/shapes-3d.js), so they sway as if they had weight.
(function (AR) {
  'use strict';

  const { ball, cone, tube, ring, fin, onHead, onHeadSkin, onHeadPatch, at2d, pair, bodySurfaceZ, swing, backFin, sideFins, darker, line, dot, feather, fluffy, lie, OUTLINE, WHITE, RIG } = AR.shapes3d;
  const { surface, eye, onSurface, outward } = AR.faceKit3d;
  const BODY = surface([RIG.body.x, RIG.body.y, 0], [RIG.body.rx, RIG.body.ry, RIG.body.rz]);
  // A flat patch lying on the body's skin, in direction dir from its middle.
  const BELLY = surface([RIG.body.x + 14, RIG.body.y - 6, 0], [22, 30, 25]);
  // The turtle's shell, as a dome over the back.
  const SHELL_AT = [-18, 78, 0];
  const SHELL_R = [30, 46, 36];
  const SHELL = surface(SHELL_AT, SHELL_R);
  const QUILL_TIP = '#f1e4c8'; // a porcupine quill's pale tip
  // A shell plate lying on the dome, lifted clear of it (a flat disc on a curve would sink in at its edges).
  const plate = (dir, r, color, lift) => ball(onSurface(SHELL, dir, -lift), r, color, { face: outward(SHELL, dir), ink: false });
  const onBody = (dir, r, color, s = BODY) => ball(onSurface(s, dir, -0.6), r, color, { face: outward(s, dir), ink: false });
  // A part whose shapes all hang off `bone` (unless a shape says otherwise).
  AR.part3d = (bone, build) => (c) => Object.freeze(build(c).map((s) => (s.bone ? s : Object.freeze({ ...s, bone }))));
  const P = AR.part3d;

  // Tail feathers fanned out from `base` [x, y] (y up): one per angle, the
  // middle ones longest, spread a little front to back so the fan has depth.
  const fan = (base, angles, len, width, colors) => angles.flatMap((a, i) => {
    const off = i - (angles.length - 1) / 2;
    return feather([base[0], base[1], off * 3], a, len - Math.abs(off) * 4, width, colors[i % colors.length]);
  });
  // A bird's wing on each side: long flight feathers fanning back from the
  // wrist, the shorter coverts over their roots, and a rounded shoulder.
  const wing = (c, s) => {
    const bone = s > 0 ? 'wingNear' : 'wingFar';
    const z = s * 32;
    const layer = (i) => z + s * (i * 0.7); // each feather a hair nearer the outside than the last
    return [
      ...[[-6, 100, 1.95, 50], [-10, 97, 2.15, 52], [-14, 94, 2.35, 50], [-19, 91, 2.55, 46], [-24, 89, 2.75, 40]]
        .flatMap(([x, y, a, len], i) => feather([x, y, layer(i)], a, len, 13, i % 2 ? darker(c.body, 0.92) : c.body, { bone })),
      ...[[-8, 112, 2.0], [-14, 110, 2.3], [-20, 107, 2.6]].flatMap(([x, y, a], i) => feather([x, y, layer(6 + i)], a, 26, 12, c.belly, { bone })),
      ball([-10, 120, z + s * 3], [11, 14, 6], c.belly, { rot: [s * 0.25, 0, 0.45], bone }), // the shoulder
    ];
  };

  AR.PARTS_3D = Object.freeze({
    // --- Pig ---
    // A corkscrew tail: a springy coil out of the rump, tightening to its tip.
    curlyTail: P('tail', (c) => [
      tube(Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;              // 0 at the rump, 1 at the tip
        const a = t * Math.PI * 2 * 2.2; // two and a bit turns
        const r = 8 * (1 - t * 0.45);
        return [-28 - t * 26, 64 + (1 - Math.cos(a)) * r, Math.sin(a) * r]; // round the tail's line, so it shows from either side
      }), 3, c.accent),
    ]),
    // Ears that flop forward at the tips, pink inside.
    pigEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, -22, s * 13), [
      cone(onHead(-4, -22, s * 13), 12, 26, [0.45, 1, s * 0.5], c.accent),
      cone(onHead(-2, -23, s * 15), 6, 16, [0.45, 1, s * 0.5], c.detail),
    ], s))),
    // A big round nose disc with a raised rim and two oval nostrils, and heavy jowls below.
    snout: P('head', (c) => [
      ball(onHead(27, 10), [10, 12, 14], c.accent),
      ring(onHead(35, 10), 10, 2.2, [1, 0, 0], darker(c.accent, 0.88)),
      ...pair((s) => [
        ball(onHead(36, 10, s * 4.5), [2, 4, 2.6], OUTLINE),
        ball(onHead(14, 19, s * 13), [11, 7, 9], c.body), // a jowl
      ]),
    ]),

    // --- Chicken ---
    // A rooster's tail: broad feathers fanned up, and two long sickle feathers arching over them.
    tailFeathers: P('tail', (c) => [
      ...fan([-28, 66], [1.7, 1.95, 2.2, 2.45, 2.7], 46, 14, [c.body, darker(c.body, 0.9)]),
      ...pair((s) => [tube([[-28, 70, s * 3], [-44, 116, s * 4], [-66, 112, s * 4], [-74, 90, s * 3]], 3, darker(c.body, 0.85))]),
    ]),
    comb: P('head', (c) => swing('hair', onHead(2, -28), [[-12, 28, 9], [-2, 36, 11], [10, 34, 10], [20, 26, 8]]
      .map(([dx, dy, r]) => ball(onHead(dx, -dy), [r, r * 1.1, 5], c.detail)))),
    wings: (c) => Object.freeze(pair((s) => wing(c, s))),
    beak: P('head', (c) => [
      cone(onHead(22, 3), 8, 26, [1, -0.1, 0], c.accent),
      cone(onHead(22, 9), 5, 18, [1, -0.35, 0], c.accent), // the lower half
      ...pair((s) => [dot(onHead(29, 1, s * 4), 1.1)]), // nostrils
    ]),
    // Two fleshy lobes hanging under the beak.
    wattle: P('head', (c) => swing('hair', onHead(24, 12), pair((s) => [ball(onHead(25, 21, s * 3.5), [5, 10, 4], c.detail)]))),

    // --- Lion ---
    lionTail: P('tail', (c) => [
      tube([at2d(-28, -50), at2d(-54, -44), at2d(-66, -66), at2d(-64, -88)], 3.5, c.body),
      ...fluffy(at2d(-64, -96), 10, c.accent, {}, 12), // the tuft of hair on the end
    ]),
    // A shaggy ring of pointed tufts around the face (as in 2D), on a round
    // mane, with a gap on top for the ears to stand up through.
    mane: P('head', (c) => swing('hair', onHead(-8, 0), [
      ball(onHead(-10, 4), [22, 38, 40], c.accent),
      ...Array.from({ length: 11 }, (_, i) => {
        const a = 0.6 + (i / 10) * (Math.PI * 2 - 1.2);
        const [y, z] = [Math.cos(a), Math.sin(a)];
        return cone(onHead(-12, -y * 32 + 4, z * 32), 12, 22, [-0.35, y, z], c.accent);
      }),
    ], 0, 0.4)),
    // A lion's muzzle: two whisker pads dotted with whisker roots, and a dark nose.
    lionMuzzle: P('head', (c) => [
      ...pair((s) => [
        ball(onHead(25, 12, s * 7), [10, 8, 9], c.belly),
        ...[[22, 10], [27, 13], [24, 16]].map(([dx, dy]) => ball(onHead(dx + 6, dy, s * 13), 1.2, OUTLINE, { ink: false })),
      ]),
      cone(onHead(35, 1), 7, 8, [0, -1, 0], c.detail, { seg: 3 }),
      ball(onHead(32, 18), [7, 5, 7], c.belly), // the chin
    ]),
    catEars: P('head', (c) => pair((s) => swing('ear', onHead(-4, -24, s * 15), [
      ball(onHead(-4, -28, s * 15), [10, 12, 5], c.body),
      ball(onHead(-3, -28, s * 18), [5, 7, 2], c.belly),
    ], s, 0.6))),

    // --- Turtle ---
    turtleTail: P('tail', (c) => [cone(at2d(-28, -40), 6, 24, [-1, 0.1, 0], c.body)]),
    // A turtle's horny beak: the upper half hooked down over the lower.
    turtleBeak: P('head', (c) => [
      ball(onHead(24, 8), [12, 9, 12], c.detail),
      cone(onHead(30, 6), 7, 12, [0.6, -1, 0], c.detail),
      ball(onHead(23, 16), [9, 4, 9], AR.color.adjust(c.detail, (h) => ({ ...h, l: h.l * 0.8 }))),
      ...pair((s) => [ball(onHead(32, 1, s * 4), 1.5, OUTLINE, { ink: false })]),
    ]),
    // A domed shell over the back, its rim showing round the edge, covered in
    // plates (as in 2D): brown plates parted by pale tan grooves, in rows over the dome.
    shell: P('body', (c) => [
      ball(SHELL_AT, SHELL_R, c.accent),
      ball(at2d(-20, -78), [33, 49, 20], c.detail), // the rim, showing round the edge
      ...[0.5, 0, -0.5].flatMap((y) => [-1.05, -0.5, 0, 0.5, 1.05].flatMap((a) => {
        const dir = [-Math.cos(a), y, Math.sin(a)];
        return [plate(dir, [13, 14, 2.5], c.detail, 2), plate(dir, [10, 11, 3], darker(c.accent, 0.85), 2.6)];
      })),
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
    // Plates across the belly, like a crocodile's (the dragon's).
    bellyPlates: P('body', (c) => [-0.62, -0.36, -0.1, 0.16, 0.42].flatMap((y) => [-0.45, 0, 0.45].map((z) =>
      onBody([0.85, y, z], [9, 1.5, 1], AR.color.adjust(c.belly, (h) => ({ ...h, l: h.l * 0.72 })), BELLY)))),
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
    // A crescent tail, the top lobe longer.
    sharkTail: P('tail', (c) => [fin([[-28, 56], [-80, 104], [-62, 60], [-80, 22]], 0, 8, c.accent)]),
    // The tall fin of a shark: up from the back, swept back behind the head.
    dorsalFin: P('body', (c) => [...backFin([[-10, 112], [-64, 158], [-52, 122], [-36, 86]], c.accent, 8), ...sideFins(c.accent)]),
    // A shark's long pointed snout, a pale jaw under it, and gill slits on each side.
    sharkSnout: P('head', (c) => [
      cone(onHead(6, 4), 20, 40, [1, -0.12, 0], c.body),
      ball(onHead(10, 4), [16, 18, 20], c.body),
      ball(onHead(20, 13), [22, 6, 15], c.belly),
      ...pair((s) => [
        ball(onHead(38, 4, s * 5), 1.6, OUTLINE, { ink: false }),
        ...[-14, -8, -2].map((dx) => tube([onHeadSkin(dx, 0, s), onHeadSkin(dx - 1, 8, s), onHeadSkin(dx - 3, 16, s)], 1.4, c.accent, { ink: false })),
      ]),
    ]),
    // A wide dark mouth along the front of the snout, with a jagged row of
    // pointed teeth all along it (white on the dark, so they show).
    teeth: P('head', () => [
      ball(onHead(21, 9), [22.5, 3.5, 15.5], OUTLINE, { ink: false }),
      ...Array.from({ length: 9 }, (_, i) => {
        const a = -1.3 + (i / 8) * 2.6;
        return cone(onHead(20 + 23 * Math.cos(a), 6.5, 16 * Math.sin(a)), 2.4, 7, [0, -1, 0], WHITE, { ink: false });
      }),
    ]),

    // --- Frog ---
    frogSpots: P('body', (c) => pair((s) => [[-18, 96, 8], [6, 52, 7], [-22, 58, 6], [12, 94, 6], [-28, 78, 5]]
      .map(([x, y, r]) => ball([x, y, bodySurfaceZ(x, y, s)], [r, r, 2.5], c.accent)))),
    // Bulging golden eyes on top of the head, with a sideways bar pupil (like a
    // real frog's), and the round eardrum behind each one.
    bigEyes: P('head', (c) => pair((s) => {
      const bulge = surface(onHead(2, -26, s * 13), 14);
      return [ball(bulge.at, 14, c.body), ...eye(bulge, [0.5, 0.25, 0.83 * s], 'bar', 1.35), onHeadPatch(-5, 5, s, [8.5, 8.5, 3], darker(c.body, 0.62))];
    })),
    // A wide mouth from cheek to cheek, two nostrils above it and a pale throat pouch below.
    wideMouth: P('head', (c) => [
      tube([onHead(18, 10, 22), onHead(29, 6, 10), onHead(31, 6, 0), onHead(29, 6, -10), onHead(18, 10, -22)], 1.6, OUTLINE),
      ...pair((s) => [dot(onHead(28, -4, s * 6))]),
      ball(onHead(10, 25), [15, 7, 16], c.belly),
    ]),

    // --- Porcupine ---
    // Quills all over the back, sides and the back of the head, evenly (from the
    // same spots as fur: js/render3d/fur-3d.js), swept back and bristling out:
    // dark, banded, with a pale tip. Longest on the back, short on the head.
    quills: P('body', (c) => AR.skinSpots3d({ body: 110, belly: 0, head: 36 })
      .filter((p) => (p.bone === 'head' ? p.out[0] < -0.15 : p.out[0] < 0.15 && p.out[1] > -0.45))
      .flatMap((p, i) => {
        const swept = lie(p.out, [-1, -0.25, 0]);
        const dir = swept.map((v, k) => v + p.out[k] * 0.9);
        const len = p.bone === 'head' ? 18 : 30 + 10 * Math.max(0, -p.out[0]);
        // The pale tip starts inside the dark shaft (where it is still thicker than the tip), so they join.
        const mid = p.at.map((v, k) => v + dir[k] * len * 0.5);
        return [
          cone(p.at, 3.4, len * 0.72, dir, i % 3 ? c.detail : c.accent, { bone: p.bone }),
          cone(mid, 1.6, len * 0.5, dir, QUILL_TIP, { ink: false, bone: p.bone }),
        ];
      })),
    // A blunt pale snout with a big dark nose and a few whiskers.
    nose: P('head', (c) => [
      ball(onHead(20, 8), [16, 12, 14], c.belly),
      ball(onHead(33, 5), [8, 7, 7], c.detail),
      ...pair((s) => swing('whisker', onHead(30, 9, s * 6), [3, 10].map((dy) => line([onHead(30, 9, s * 7), onHead(46, dy, s * 16)], 0.7)), s)),
    ]),

    // --- Elephant ---
    elephantTail: P('tail', (c) => [tube([at2d(-30, -56), at2d(-50, -28)], 2.8, c.body), ...fluffy(at2d(-52, -24), 6, c.accent, {}, 8)]),
    // Great flapping ears, fanned out to the sides.
    elephantEars: P('head', (c) => pair((s) => swing('ear', onHead(-10, -12, s * 22), [
      ball(onHead(-14, -2, s * 27), [26, 34, 4], c.body, { rot: [0, s * 0.35, 0] }),
      ball(onHead(-14, -2, s * 30), [17, 24, 2], c.accent, { rot: [0, s * 0.35, 0] }),
    ], s, 0.6))),
    // A long trunk, thick at the face and thinner to the curled-up tip,
    // wrinkled in rings along its length, with two nostrils at the end.
    trunk: P('head', (c) => swing('trunk', onHead(24, 6), [
      tube([onHead(22, 4), onHead(40, 8), onHead(48, 22)], 8, c.body),
      tube([onHead(48, 22), onHead(50, 36), onHead(56, 44)], 6, c.body),
      ...[[30, 6, 7.9, [1, -0.25, 0]], [37, 8, 7.7, [1, -0.5, 0]], [45, 15, 7.4, [0.6, -1, 0]], [49, 28, 6.4, [0.15, -1, 0]], [52, 38, 6, [0.6, -1, 0]]]
        .map(([dx, dy, r, axis]) => ring(onHead(dx, dy), r, 1, axis, darker(c.body, 0.82), { ink: false })),
      ball(onHead(57, 46), [7, 5, 7], c.belly),
      ...pair((s) => [dot(onHead(58, 50, s * 2.5), 1.4)]),
    ])),
    tusks: P('head', (c) => pair((s) => [cone(onHead(18, 14, s * 11), 4, 28, [0.7, -0.5, s * 0.15], c.detail)])),

    // --- Flamingo ---
    flamingoTail: P('tail', (c) => fan([-28, 72], [2.0, 2.25, 2.5, 2.75], 44, 13, [c.body, c.detail])),
    // A thick bent beak: pale to the bend, then a dark tip pointing down.
    bentBeak: P('head', (c) => [
      cone(onHead(20, 2), 10, 30, [1, -0.2, 0], c.detail),
      ball(onHead(46, 7), 7, c.detail),
      cone(onHead(47, 8), 7, 22, [0.25, -1, 0], c.accent),
    ]),
  });
})(window.AR = window.AR || {});
