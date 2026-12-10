// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Body parts of the Chinese zodiac animals (how parts work is explained in
// js/animals/parts.js). Added to AR.PARTS, so fusions can borrow them.
// Coordinates: facing right, feet at (0, 0), up is negative y.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const TAU = Math.PI * 2;
  const part = (layer, draw) => Object.freeze({ layer, draw });

  // Same clip-to-body helper as the original parts.
  function onBody(ctx, R, paint) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(R.body.x, R.body.y, R.body.rx - 2, R.body.ry - 2, 0, 0, TAU);
    ctx.clip();
    paint();
    ctx.restore();
  }

  const ZODIAC = {
    // --- Rat ---
    roundEars: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, dy] of [[-16, -26], [12, -30]]) {
        D.circle(ctx, H.x + dx, H.y + dy, 14, c.body);
        D.circle(ctx, H.x + dx, H.y + dy, 8, c.accent);
      }
    }),
    // A rat's long pointed snout, with a pink nose on the tip.
    ratSnout: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 21, H.y], [H.x + 46, H.y + 7], [H.x + 16, H.y + 17]], c.body); // below the eye
      D.circle(ctx, H.x + 46, H.y + 7, 5, c.accent);
    }),
    whiskers: part('face', (ctx, { head: H }, c) => {
      for (const dy of [-6, 1, 8]) D.hair(ctx, H.x + 32, H.y + 6, H.x + 60, H.y + dy, c.detail);
    }),
    ratTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.accent, 4, (p) => { p.moveTo(-30, -44); p.bezierCurveTo(-72, -40, -58, -8, -92, -18); })),

    // --- Ox ---
    oxHorns: part('mid', (ctx, { head: H }, c) => D.stroke(ctx, c.accent, 7, (p) => {
      p.moveTo(H.x - 14, H.y - 22); p.quadraticCurveTo(H.x - 42, H.y - 30, H.x - 34, H.y - 58);
      p.moveTo(H.x + 16, H.y - 24); p.quadraticCurveTo(H.x + 44, H.y - 30, H.x + 36, H.y - 58);
    })),
    noseRing: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 24, H.y + 10, 15, 12, c.belly);
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(H.x + 31, H.y + 21, 6, 0, TAU);
      ctx.stroke();
    }),
    tuftTail: part('back', (ctx, R, c) => {
      D.line(ctx, -30, -52, -54, -26, c.body, 5);
      D.ellipse(ctx, -56, -22, 7, 10, c.accent);
    }),

    // --- Tiger ---
    tigerStripes: part('mid', (ctx, R, c) => onBody(ctx, R, () => {
      for (const y of [-104, -84, -64, -44]) D.poly(ctx, [[-40, y - 6], [-6, y], [-40, y + 6]], c.accent);
      for (const y of [-94, -54]) D.poly(ctx, [[40, y - 5], [14, y], [40, y + 5]], c.accent);
    })),
    // A pale muzzle with whisker dots and a nose, and dark stripes across the forehead and cheek.
    tigerMuzzle: part('face', (ctx, { head: H }, c) => {
      for (const [x0, y0, x1, y1] of [[H.x - 2, H.y - 29, H.x + 2, H.y - 19], [H.x + 8, H.y - 29, H.x + 9, H.y - 20], [H.x - 12, H.y - 24, H.x - 5, H.y - 16],
        [H.x - 4, H.y + 10, H.x + 6, H.y + 6]]) D.line(ctx, x0, y0, x1, y1, c.accent, 3);
      D.ellipse(ctx, H.x + 21, H.y + 11, 14, 10, c.belly);
      for (const [dx, dy] of [[16, 10], [21, 13], [17, 15]]) D.circle(ctx, H.x + dx, H.y + dy, 1.4, D.OUTLINE);
      D.poly(ctx, [[H.x + 28, H.y + 2], [H.x + 38, H.y + 2], [H.x + 33, H.y + 8]], c.accent);
    }),
    tigerTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 7, (p) => { p.moveTo(-28, -50); p.quadraticCurveTo(-70, -46, -66, -92); });
      D.ellipse(ctx, -66, -94, 6, 8, c.accent);
    }),

    // --- Rabbit ---
    longEars: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, rot] of [[-8, -0.18], [12, 0.15]]) {
        D.ellipse(ctx, H.x + dx, H.y - 58, 10, 32, c.body, rot);
        D.ellipse(ctx, H.x + dx, H.y - 56, 5, 22, c.accent, rot);
      }
    }),
    buckTeeth: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + H.r - 2, H.y + 4, 5, 4, c.accent);
      D.poly(ctx, [[H.x + 18, H.y + 14], [H.x + 26, H.y + 14], [H.x + 26, H.y + 24], [H.x + 18, H.y + 24]], '#fff');
      for (const dy of [0, 7]) D.hair(ctx, H.x + 28, H.y + 6, H.x + 52, H.y + dy, c.detail); // whiskers
    }),
    puffTail: part('back', (ctx, R, c) => D.circle(ctx, -36, -50, 13, c.belly)),

    // --- Dragon ---
    antlers: part('mid', (ctx, { head: H }, c) => D.stroke(ctx, c.detail, 5, (p) => {
      p.moveTo(H.x - 10, H.y - 24); p.lineTo(H.x - 22, H.y - 60);
      p.moveTo(H.x - 17, H.y - 44); p.lineTo(H.x - 34, H.y - 52);
      p.moveTo(H.x + 10, H.y - 26); p.lineTo(H.x + 16, H.y - 62);
      p.moveTo(H.x + 13, H.y - 46); p.lineTo(H.x + 30, H.y - 54);
    })),
    dragonWhiskers: part('face', (ctx, { head: H }, c) => D.stroke(ctx, c.detail, 3, (p) => {
      p.moveTo(H.x + 26, H.y + 6); p.quadraticCurveTo(H.x + 58, H.y + 2, H.x + 62, H.y + 30);
      p.moveTo(H.x + 22, H.y + 14); p.quadraticCurveTo(H.x + 44, H.y + 30, H.x + 28, H.y + 50);
    })),
    // A long crocodile-like snout: a bony ridge, flared nostrils, a jaw with fangs.
    dragonSnout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 31, H.y + 18, 15, 6, c.belly);                      // the lower jaw
      D.poly(ctx, [[H.x + 40, H.y + 17], [H.x + 43, H.y + 25], [H.x + 46, H.y + 17]], '#fff'); // a fang
      D.ellipse(ctx, H.x + 35, H.y + 10, 21, 8.5, c.body, -0.06);              // the snout, below the eye
      D.ellipse(ctx, H.x + 53, H.y + 5, 7, 6, c.body);                          // the nostril's bump
      D.circle(ctx, H.x + 55, H.y + 4, 2.2, D.OUTLINE);
      D.line(ctx, H.x + 8, H.y - 12, H.x + 22, H.y - 9, c.accent, 3);           // a brow ridge
    }),
    // A flowing mane: flame-shaped tufts streaming back from the head.
    dragonMane: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, dy, a, len] of [[-18, -22, -2.5, 30], [-26, -6, -2.85, 34], [-26, 12, 2.95, 32], [-18, 28, 2.6, 26]]) {
        const [x, y] = [H.x + dx, H.y + dy];
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        D.poly(ctx, [[x - uy * 9, y + ux * 9], [x + ux * len, y + uy * len], [x + uy * 9, y - ux * 9]], c.accent);
      }
    }),
    // A long tail sweeping back and up, ridged with spikes, ending in a tuft.
    dragonTail: part('back', (ctx, R, c) => {
      for (const [x, y, a] of [[-52, -40, -1.9], [-76, -50, -2.3], [-92, -72, -2.8]]) {
        const [ux, uy] = [Math.cos(a), Math.sin(a)];
        D.poly(ctx, [[x - uy * 6, y + ux * 6], [x + ux * 16, y + uy * 16], [x + uy * 6, y - ux * 6]], c.accent);
      }
      D.stroke(ctx, c.body, 13, (p) => { p.moveTo(-24, -44); p.bezierCurveTo(-64, -28, -96, -46, -96, -88); });
      for (const a of [-2.2, -1.6, -1.0]) D.poly(ctx, [[-100, -88], [-96 + Math.cos(a) * 22, -94 + Math.sin(a) * 22], [-92, -88]], c.accent);
    }),
    // Pale plates across the belly, like a crocodile's.
    bellyPlates: part('mid', (ctx, R, c) => {
      ctx.strokeStyle = AR.color.adjust(c.belly, (h) => ({ ...h, l: h.l * 0.72 }));
      ctx.lineWidth = 2.5;
      for (const y of [-90, -78, -66, -54, -44]) {
        ctx.beginPath();
        ctx.moveTo(-2, y);
        ctx.quadraticCurveTo(10, y + 4, 24, y - 1);
        ctx.stroke();
      }
    }),
    dragonSpines: part('back', (ctx, R, c) => {
      for (const [x, y] of [[-26, -112], [-34, -90], [-36, -66], [-30, -42]]) D.poly(ctx, [[x, y - 9], [x - 20, y], [x, y + 9]], c.accent);
    }),

    // --- Horse ---
    horseMane: part('mid', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x - 6, H.y - 24], [H.x - 2, H.y - 48], [H.x + 8, H.y - 26]], c.body); // ear
      for (let i = 0; i < 4; i++) D.ellipse(ctx, H.x - 24 + i * 2, H.y - 16 + i * 15, 10, 14, c.accent);
    }),
    longMuzzle: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 12, H.y - 10, 4, 13, c.detail, 0.5); // blaze
      D.ellipse(ctx, H.x + 27, H.y + 10, 18, 13, c.belly);
      D.circle(ctx, H.x + 36, H.y + 8, 2.5, D.OUTLINE);
    }),
    horseTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.accent, 10, (p) => { p.moveTo(-30, -64); p.quadraticCurveTo(-72, -62, -64, -16); })),

    // --- Goat ---
    curledHorns: part('mid', (ctx, { head: H }, c) => D.stroke(ctx, c.accent, 8, (p) => {
      p.arc(H.x - 20, H.y - 14, 15, Math.PI * 1.15, Math.PI * 2.7);
      p.moveTo(H.x + 26, H.y - 26);
      p.arc(H.x + 12, H.y - 26, 14, 0, Math.PI * 1.2, true);
    })),
    goatBeard: part('face', (ctx, { head: H }, c) =>
      D.poly(ctx, [[H.x + 12, H.y + 20], [H.x + 20, H.y + 46], [H.x + 28, H.y + 18]], c.detail)),
    goatTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -84], [-46, -102], [-32, -72]], c.body)),

    // --- Monkey ---
    monkeyEars: part('mid', (ctx, { head: H }, c) => {
      D.circle(ctx, H.x - 30, H.y - 2, 12, c.body);
      D.circle(ctx, H.x - 30, H.y - 2, 6, c.belly);
    }),
    // A pale face patch; it draws its own eye on top (see AR.EYE_PARTS).
    monkeyFace: part('face', (ctx, { head: H }, c, f) => {
      D.ellipse(ctx, H.x + 12, H.y + 4, 18, 21, c.belly);
      if (f.state === 'ko') { D.text(ctx, 'x', H.x + 13, H.y + 3, { size: 20 }); return; }
      D.ellipse(ctx, H.x + 13, H.y - 4, 8, 9, '#fff');
      D.circle(ctx, H.x + 16, H.y - 3, 4.5, D.OUTLINE);
      D.line(ctx, H.x + 2, H.y - 18, H.x + 22, H.y - 12, D.OUTLINE, 1);
    }),
    monkeyTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.body, 6, (p) => { p.moveTo(-30, -48); p.bezierCurveTo(-82, -40, -82, -112, -56, -110); })),

    // --- Dog ---
    // Seen side-on, the near ear hangs down over the side of the head.
    floppyEars: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 14, H.y + 2, 11, 25, c.accent, 0.3);
    }),
    dogSnout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 24, H.y + 10, 15, 11, c.belly);
      D.ellipse(ctx, H.x + 37, H.y + 6, 6, 5, c.detail);
    }),
    waggyTail: part('back', (ctx, R, c, f) => {
      ctx.save();
      ctx.translate(-30, -60);
      ctx.rotate(-0.9 + Math.sin(f.age * 0.4) * 0.35); // wags
      D.ellipse(ctx, 0, -16, 6, 18, c.body);
      ctx.restore();
    }),
  };

  AR.PARTS = AR.addParts(AR.PARTS, ZODIAC);
  AR.EYE_PARTS = new Set([...AR.EYE_PARTS, 'monkeyFace']);
})(window.AR = window.AR || {});
