// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Body parts of the Western zodiac animals (how parts work is explained in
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

  // Puffs of wool around the body's edge (angles in tenths of a turn).
  const WOOL = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * TAU), Math.sin((i / 10) * TAU)]);

  const WESTERN = {
    // --- Ram (Aries) ---
    woolCoat: part('mid', (ctx, { body: B, head: H }, c) => {
      for (const [cx, sy] of WOOL) D.circle(ctx, B.x + cx * (B.rx - 4), B.y + sy * (B.ry - 4), 13, c.body);
      D.ellipse(ctx, B.x, B.y + 4, B.rx - 8, B.ry - 10, c.belly);
      for (const dx of [-14, 0, 14]) D.circle(ctx, H.x + dx - 4, H.y - 26, 11, c.body); // a woolly top-knot
    }),
    // On the face layer so the curl shows over the side of the head (the eye is on the other side).
    ramHorns: part('face', (ctx, { head: H }, c) => {
      D.stroke(ctx, c.accent, 9, (p) => p.arc(H.x - 12, H.y - 2, 17, -2.2, 2.4));
      D.stroke(ctx, c.accent, 6, (p) => p.arc(H.x - 12, H.y - 2, 6, 2.4, 5.2));
    }),
    ramFace: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 22, H.y + 10, 14, 12, c.accent);
      D.circle(ctx, H.x + 32, H.y + 8, 2.5, D.OUTLINE);
    }),

    // --- Parrot (Gemini) ---
    parrotTail: part('back', (ctx, R, c) => {
      D.ellipse(ctx, -44, -38, 8, 36, c.accent, 0.55);
      D.ellipse(ctx, -36, -36, 7, 30, c.body, 0.35);
    }),
    crest: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, rot] of [[-14, -0.7], [-6, -0.4], [4, -0.15]]) D.ellipse(ctx, H.x + dx, H.y - 36, 5, 15, c.belly, rot);
    }),
    hookBeak: part('face', (ctx, { head: H }, c) => D.poly(ctx, [[H.x + 20, H.y - 8], [H.x + 42, H.y - 4],
      [H.x + 44, H.y + 16], [H.x + 34, H.y + 10], [H.x + 22, H.y + 12]], c.detail)),

    // --- Crab (Cancer) ---
    crabLegs: part('back', (ctx, R, c) => {
      for (const dy of [0, 14, 28]) {
        D.stroke(ctx, c.body, 5, (p) => { p.moveTo(-20, -84 + dy); p.lineTo(-52, -96 + dy * 1.4); p.lineTo(-62, -60 + dy * 1.4); });
      }
    }),
    // A crab's wide, flat shell over its body, spiked along the front edge.
    carapace: part('mid', (ctx, R, c) => {
      for (const x of [-34, -20, 26, 38]) D.poly(ctx, [[x - 5, -98], [x + (x > 0 ? 9 : -9), -108], [x + 5, -100]], c.body);
      D.ellipse(ctx, 2, -96, 46, 20, c.body);
      for (const [x, y, r] of [[-14, -100, 4], [4, -104, 5], [20, -98, 3.5]]) D.circle(ctx, x, y, r, c.accent);
    }),
    eyeStalks: part('mid', (ctx, { head: H }, c) => {
      for (const [bx, tx] of [[H.x + 2, H.x - 4], [H.x + 18, H.x + 22]]) {
        D.line(ctx, bx, H.y - 22, tx, H.y - 52, c.body, 5);
        D.circle(ctx, tx, H.y - 54, 7, '#fff');
        D.circle(ctx, tx + 2, H.y - 54, 3, D.OUTLINE);
      }
    }),
    pincers: part('face', (ctx, R, c) => {
      D.ellipse(ctx, 54, -90, 17, 9, c.body, 0.35);
      D.ellipse(ctx, 54, -108, 19, 12, c.body, -0.35);
      D.circle(ctx, 40, -98, 9, c.accent);
    }),

    // --- Unicorn (Virgo) ---
    unicornTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.accent, 10, (p) => { p.moveTo(-30, -64); p.quadraticCurveTo(-74, -60, -64, -14); });
      D.stroke(ctx, c.detail, 4, (p) => { p.moveTo(-34, -64); p.quadraticCurveTo(-68, -58, -60, -22); });
    }),
    unicornMane: part('mid', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x - 6, H.y - 24], [H.x - 2, H.y - 48], [H.x + 8, H.y - 26]], c.body); // ear
      for (let i = 0; i < 4; i++) D.ellipse(ctx, H.x - 24 + i * 2, H.y - 16 + i * 15, 10, 14, i % 2 ? c.detail : c.accent);
    }),
    unicornHorn: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 2, H.y - 24], [H.x + 24, H.y - 80], [H.x + 22, H.y - 20]], c.detail);
      for (const t of [0.3, 0.55]) D.line(ctx, H.x + 4 + t * 16, H.y - 24 - t * 50, H.x + 22 + t * 2, H.y - 22 - t * 50, D.OUTLINE, 2);
    }),
    unicornMuzzle: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 26, H.y + 10, 16, 12, c.belly);
      D.circle(ctx, H.x + 35, H.y + 8, 2.5, D.OUTLINE);
    }),

    // --- Wolf (Libra) ---
    wolfEars: part('mid', (ctx, { head: H }, c) => {
      for (const dx of [-16, 8]) {
        // Tall enough to stand clear of a lion's mane, if it has one.
        D.poly(ctx, [[H.x + dx - 13, H.y - 16], [H.x + dx, H.y - 66], [H.x + dx + 13, H.y - 18]], c.body);
        D.poly(ctx, [[H.x + dx - 5, H.y - 24], [H.x + dx, H.y - 52], [H.x + dx + 5, H.y - 25]], c.belly);
      }
    }),
    wolfSnout: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 10, H.y - 2], [H.x + 46, H.y + 6], [H.x + 44, H.y + 18], [H.x + 10, H.y + 20]], c.belly);
      D.ellipse(ctx, H.x + 45, H.y + 8, 6, 5, c.detail);
    }),
    wolfTail: part('back', (ctx, R, c) => { // bushy, hanging low
      D.ellipse(ctx, -46, -60, 13, 32, c.body, 0.9);
      D.ellipse(ctx, -64, -44, 8, 12, c.belly, 0.9);
    }),

    // --- Scorpion (Scorpio) ---
    stingerTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 16, (p) => { p.moveTo(-30, -60); p.bezierCurveTo(-80, -90, -70, -190, -6, -188); });
      for (const [x, y] of [[-54, -86], [-64, -122], [-56, -156], [-32, -180]]) D.line(ctx, x - 6, y - 4, x + 6, y + 4, c.accent, 2);
      D.poly(ctx, [[-8, -200], [22, -184], [-6, -176]], c.accent);
    }),
    armorBands: part('mid', (ctx, R, c) => onBody(ctx, R, () => {
      for (const y of [-100, -80, -60, -40]) D.line(ctx, -40, y, 40, y + 4, c.accent, 3);
    })),
    scorpionClaws: part('face', (ctx, R, c) => {
      for (const [x, y] of [[46, -112], [56, -84]]) {
        D.ellipse(ctx, x, y, 13, 9, c.body);
        D.line(ctx, x + 2, y, x + 13, y, D.OUTLINE, 2);
      }
    }),

    // --- Dolphin (Aquarius) ---
    dolphinTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 12, (p) => { p.moveTo(-28, -60); p.quadraticCurveTo(-58, -64, -64, -36); });
      D.poly(ctx, [[-64, -36], [-86, -44], [-70, -30], [-80, -14], [-58, -28]], c.accent);
    }),
    dolphinFin: part('mid', (ctx, R, c) =>
      D.poly(ctx, [[-30, -96], [-40, -132], [-8, -110]], c.accent)),
    dolphinBeak: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 34, H.y + 10, 16, 8, c.body);
      ctx.strokeStyle = D.OUTLINE; // a thin smile
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(H.x + 24, H.y + 12);
      ctx.quadraticCurveTo(H.x + 36, H.y + 16, H.x + 46, H.y + 10);
      ctx.stroke();
      D.circle(ctx, H.x - 2, H.y - 26, 3, c.accent); // blowhole
    }),

    // --- Fish (Pisces) ---
    fishTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -72], [-76, -108], [-60, -72], [-76, -34]], c.accent)),
    fishFin: part('mid', (ctx, R, c) => D.poly(ctx, [[-32, -94], [-30, -128], [-4, -108]], c.accent)),
    fishLips: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 29, H.y + 12, 7, 6, c.accent);
      D.stroke(ctx, c.accent, 2, (p) => p.arc(H.x - 10, H.y + 6, 13, -0.9, 0.9)); // gill
    }),
  };

  AR.PARTS = AR.addParts(AR.PARTS, WESTERN);
})(window.AR = window.AR || {});
