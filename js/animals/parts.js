// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Library of body parts. Every animal is the shared skeleton (draw-animal.js)
// plus some of these parts. Each part has:
//   layer - 'back' (behind body), 'mid' (on body, behind head) or 'face' (on head)
//   draw(ctx, R, c, f) - R: skeleton anchor points, c: colours of the animal the
//                        part came from, f: the fighter (for animation)
// Coordinates: facing right, feet at (0, 0), up is negative y.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const TAU = Math.PI * 2;

  // Draw inside the body outline only (stripes, spots).
  function onBody(ctx, R, paint) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(R.body.x, R.body.y, R.body.rx - 2, R.body.ry - 2, 0, 0, TAU);
    ctx.clip();
    paint();
    ctx.restore();
  }

  const part = (layer, draw) => Object.freeze({ layer, draw });

  // Adds more parts to a set of them. Two animals' parts with the same name would
  // quietly replace one another, so that is an error.
  AR.addParts = function (parts, more) {
    const clash = Object.keys(more).filter((name) => name in parts);
    if (clash.length) throw new Error(`Part names used twice: ${clash.join(', ')}`);
    return Object.freeze({ ...parts, ...more });
  };

  AR.PARTS = Object.freeze({
    // --- Pig ---
    curlyTail: part('back', (ctx, R, c) =>
      D.stroke(ctx, c.accent, 5, (p) => p.arc(-40, -62, 9, 0, TAU * 0.8))),
    pigEars: part('mid', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x - 16, H.y - 20], [H.x - 26, H.y - 44], [H.x - 2, H.y - 28]], c.accent);
      D.poly(ctx, [[H.x + 2, H.y - 26], [H.x + 8, H.y - 50], [H.x + 20, H.y - 22]], c.accent);
    }),
    snout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + H.r - 2, H.y + 10, 13, 10, c.accent);
      D.circle(ctx, H.x + H.r - 6, H.y + 10, 2.5, D.OUTLINE);
      D.circle(ctx, H.x + H.r + 2, H.y + 10, 2.5, D.OUTLINE);
    }),

    // --- Chicken ---
    tailFeathers: part('back', (ctx, R, c) => {
      for (const rot of [-0.9, -0.5, -0.1]) D.ellipse(ctx, -40, -88, 9, 24, c.body, rot);
    }),
    comb: part('mid', (ctx, { head: H }, c) => {
      for (const [dx, dy, r] of [[-10, -28, 9], [2, -34, 10], [14, -28, 8]]) D.ellipse(ctx, H.x + dx, H.y + dy, r, r, c.detail);
    }),
    wings: part('back', (ctx, R, c, f) => {
      // Sticks out behind the shoulders; flaps while airborne.
      const flap = f.grounded ? -0.9 : -0.9 + Math.sin(f.age * 0.6) * 0.6;
      ctx.save();
      ctx.translate(-20, -100);
      ctx.rotate(flap);
      D.ellipse(ctx, 0, -30, 17, 36, c.belly);
      D.line(ctx, 0, -6, 0, -50, c.body, 2);
      ctx.restore();
    }),
    beak: part('face', (ctx, { head: H }, c) =>
      D.poly(ctx, [[H.x + 24, H.y - 4], [H.x + 46, H.y + 4], [H.x + 24, H.y + 12]], c.accent)),
    wattle: part('face', (ctx, { head: H }, c) => D.ellipse(ctx, H.x + 25, H.y + 19, 5, 8, c.detail)),

    // --- Lion ---
    lionTail: part('back', (ctx, R, c) => {
      D.stroke(ctx, c.body, 6, (p) => { p.moveTo(-28, -50); p.quadraticCurveTo(-66, -40, -62, -86); });
      D.ellipse(ctx, -62, -90, 9, 11, c.accent);
    }),
    mane: part('mid', (ctx, { head: H }, c) => D.poly(ctx, Array.from({ length: 24 }, (_, i) => {
      const r = i % 2 ? 40 : 50;
      const a = (i / 24) * TAU;
      return [H.x - 4 + Math.cos(a) * r, H.y + Math.sin(a) * r];
    }), c.accent)),
    // A lion's muzzle: two whisker pads with whisker dots, a dark nose above them.
    lionMuzzle: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 18, H.y + 13, 10, 8, c.belly);
      D.ellipse(ctx, H.x + 30, H.y + 12, 10, 8, c.belly);
      for (const [dx, dy] of [[15, 12], [20, 15], [28, 11], [33, 14]]) D.circle(ctx, H.x + dx, H.y + dy, 1.3, D.OUTLINE);
      D.poly(ctx, [[H.x + 27, H.y + 1], [H.x + 39, H.y + 2], [H.x + 33, H.y + 8]], c.detail);
    }),
    catEars: part('mid', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 16, H.y - 24, 10, 10, c.body);
      D.ellipse(ctx, H.x + 10, H.y - 28, 10, 10, c.body);
    }),

    // --- Turtle ---
    turtleTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -46], [-50, -40], [-28, -34]], c.body)),
    // A turtle's horny beak: the upper half hooked over the lower, a nostril above.
    turtleBeak: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 20, H.y + 8], [H.x + 36, H.y + 12], [H.x + 20, H.y + 18]], c.detail);
      D.poly(ctx, [[H.x + 18, H.y - 1], [H.x + 34, H.y + 4], [H.x + 37, H.y + 13], [H.x + 20, H.y + 10]], c.detail);
      D.circle(ctx, H.x + 31, H.y + 2, 1.5, D.OUTLINE);
    }),
    shell: part('mid', (ctx, R, c) => {
      D.ellipse(ctx, -16, -78, 32, 46, c.accent);
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-16, -78, 19, 30, 0, 0, TAU);
      ctx.moveTo(-16, -108); ctx.lineTo(-16, -48);
      ctx.moveTo(-35, -78); ctx.lineTo(3, -78);
      ctx.stroke();
    }),

    // --- Snake ---
    // Scales: diamond saddles down the back, each edged darker (like a
    // python's), and pale plates across the belly.
    stripes: part('mid', (ctx, R, c) => {
      onBody(ctx, R, () => {
        for (let y = -108; y < -30; y += 17) {
          const x = -24 + Math.abs(y + 72) * 0.12; // following the curve of the back
          D.poly(ctx, [[x, y - 9], [x + 9, y], [x, y + 9], [x - 9, y]], c.detail);
          ctx.fillStyle = c.accent;
          ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 5, y); ctx.fill();
        }
      });
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(R.body.x + 10, R.body.y + 6, 17, 27, 0, 0, TAU); // the belly
      ctx.clip();
      ctx.strokeStyle = 'rgba(43, 15, 21, 0.28)';
      ctx.lineWidth = 2;
      for (let y = R.body.y - 16; y < R.body.y + 32; y += 8) { ctx.beginPath(); ctx.moveTo(R.body.x - 8, y); ctx.lineTo(R.body.x + 30, y - 3); ctx.stroke(); }
      ctx.restore();
    }),
    // A cobra's hood, spread behind the head, with an eye spot on the back.
    hood: part('back', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 15, H.y + 14, 31, 46, c.body, -0.12);
      D.ellipse(ctx, H.x - 33, H.y + 4, 4, 10, c.accent, -0.12);
      D.ellipse(ctx, H.x - 30, H.y + 32, 3.5, 7, c.accent, -0.12);
    }),
    // A snake's long, flat head: the jaw and nose stretched forward, a nostril at the tip.
    snakeSnout: part('face', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x + 23, H.y + 13, 19, 9, c.body);
      D.ellipse(ctx, H.x + 22, H.y + 19, 14, 4, c.belly);
      D.circle(ctx, H.x + 37, H.y + 9, 1.8, D.OUTLINE);
    }),
    fangs: part('face', (ctx, { head: H }) => {
      D.poly(ctx, [[H.x + 24, H.y + 20], [H.x + 27, H.y + 29], [H.x + 30, H.y + 20]], '#fff');
      D.poly(ctx, [[H.x + 32, H.y + 19], [H.x + 34, H.y + 26], [H.x + 36, H.y + 18]], '#fff');
    }),
    tongue: part('face', (ctx, { head: H }, c, f) => {
      if (f.age % 90 > 25) return; // flicks now and then
      ctx.strokeStyle = c.detail;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(H.x + 38, H.y + 15); ctx.lineTo(H.x + 54, H.y + 15);
      ctx.lineTo(H.x + 62, H.y + 9); ctx.moveTo(H.x + 54, H.y + 15); ctx.lineTo(H.x + 62, H.y + 21);
      ctx.stroke();
    }),

    // --- Shark ---
    sharkTail: part('back', (ctx, R, c) => D.poly(ctx, [[-28, -52], [-66, -86], [-54, -52], [-66, -20]], c.accent)),
    dorsalFin: part('back', (ctx, R, c) => D.poly(ctx, [[-26, -96], [-44, -150], [0, -110]], c.accent)),
    // A shark's pointed snout, a pale underside to the jaw, and gill slits behind.
    sharkSnout: part('face', (ctx, { head: H }, c) => {
      ctx.strokeStyle = c.accent; // thin gill slits, no outline
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      for (const dx of [-12, -6, 0]) {
        ctx.beginPath();
        ctx.moveTo(H.x + dx, H.y + 4);
        ctx.quadraticCurveTo(H.x + dx - 3, H.y + 11, H.x + dx - 1, H.y + 18);
        ctx.stroke();
      }
      D.ellipse(ctx, H.x + 24, H.y + 16, 16, 6, c.belly);
      D.poly(ctx, [[H.x + 21, H.y + 2], [H.x + 54, H.y + 9], [H.x + 16, H.y + 16]], c.body); // below the eye
      D.circle(ctx, H.x + 44, H.y + 8, 1.6, D.OUTLINE);
    }),
    teeth: part('face', (ctx, { head: H }) => D.poly(ctx, [
      [H.x + 2, H.y + 10], [H.x + 7, H.y + 19], [H.x + 12, H.y + 11], [H.x + 17, H.y + 20],
      [H.x + 22, H.y + 11], [H.x + 27, H.y + 18], [H.x + 30, H.y + 8],
    ], '#fff')),

    // --- Frog ---
    frogSpots: part('mid', (ctx, R, c) => onBody(ctx, R, () => {
      for (const [x, y, r] of [[-18, -96, 7], [6, -52, 6], [-22, -58, 5], [12, -94, 5]]) D.circle(ctx, x, y, r, c.accent);
    })),
    bigEyes: part('face', (ctx, { head: H }, c, f) => {
      for (const dx of [-8, 16]) {
        D.ellipse(ctx, H.x + dx, H.y - 24, 13, 13, c.body);
        D.circle(ctx, H.x + dx + 1, H.y - 25, 8, '#fff');
        if (f.state === 'ko') D.text(ctx, 'x', H.x + dx + 1, H.y - 18, { size: 16 });
        else D.circle(ctx, H.x + dx + 4, H.y - 25, 4, D.OUTLINE);
      }
    }),
    wideMouth: part('face', (ctx, { head: H }) => {
      ctx.strokeStyle = D.OUTLINE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(H.x - 6, H.y + 8);
      ctx.quadraticCurveTo(H.x + 12, H.y + 18, H.x + 29, H.y + 6);
      ctx.stroke();
    }),

    // --- Porcupine ---
    quills: part('back', (ctx, R, c) => {
      for (let i = 0; i < 11; i++) {
        const a = Math.PI * (0.55 + i * 0.075); // fan out over the back
        const [cx, cy] = [-4, -92];
        const base = (r, da) => [cx + Math.cos(a + da) * r, cy - Math.sin(a + da) * r];
        D.poly(ctx, [base(34, -0.1), base(72, 0), base(34, 0.1)], i % 2 ? c.accent : c.belly);
      }
    }),
    nose: part('face', (ctx, { head: H }, c) => D.ellipse(ctx, H.x + 29, H.y + 4, 7, 6, c.detail)),

    // --- Elephant ---
    elephantTail: part('back', (ctx, R, c) => {
      D.line(ctx, -30, -56, -50, -28, c.body, 5);
      D.ellipse(ctx, -52, -24, 5, 8, c.accent);
    }),
    elephantEars: part('mid', (ctx, { head: H }, c) => {
      D.ellipse(ctx, H.x - 18, H.y + 4, 26, 34, c.body);
      D.ellipse(ctx, H.x - 18, H.y + 4, 17, 24, c.accent);
    }),
    trunk: part('face', (ctx, { head: H }, c) => {
      D.stroke(ctx, c.body, 15, (p) => { p.moveTo(H.x + 22, H.y + 4); p.quadraticCurveTo(H.x + 50, H.y + 10, H.x + 46, H.y + 44); });
      D.ellipse(ctx, H.x + 48, H.y + 46, 8, 5, c.belly);
    }),
    tusks: part('face', (ctx, { head: H }, c) =>
      D.poly(ctx, [[H.x + 16, H.y + 14], [H.x + 34, H.y + 34], [H.x + 22, H.y + 20]], c.detail)),

    // --- Flamingo ---
    flamingoTail: part('back', (ctx, R, c) => {
      for (const rot of [-1.1, -0.8, -0.5]) D.ellipse(ctx, -38, -80, 7, 20, c.body, rot);
    }),
    bentBeak: part('face', (ctx, { head: H }, c) => {
      D.poly(ctx, [[H.x + 22, H.y - 6], [H.x + 44, H.y], [H.x + 50, H.y + 18], [H.x + 42, H.y + 22], [H.x + 38, H.y + 10],
        [H.x + 22, H.y + 10]], c.detail);
      D.poly(ctx, [[H.x + 44, H.y + 2], [H.x + 50, H.y + 18], [H.x + 42, H.y + 22], [H.x + 40, H.y + 12]], c.accent);
    }),
  });

  // Parts that draw their own eyes (the skeleton then skips the default eye).
  AR.EYE_PARTS = new Set(['bigEyes']);
})(window.AR = window.AR || {});
