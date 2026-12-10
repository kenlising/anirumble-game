// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Zodiac Temple. A pagoda under the full moon and the stars, red
// lanterns glowing, and a ring of the 12 zodiac signs on the stone floor.
// The Arcade boss is always fought here.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const TAU = Math.PI * 2;
  const STARS = 90;
  const LANTERN_Y = 300; // where the lantern string hangs lowest
  const lanternY = (x) => LANTERN_Y - Math.cos((x / W) * TAU) * 30;

  function pagoda(ctx, x) {
    let y = G - 40;
    for (let tier = 0; tier < 4; tier++) {
      const w = 120 - tier * 22;
      const h = 60 - tier * 6;
      ctx.fillStyle = '#3a1a2a';
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.fillStyle = '#f2b544';
      ctx.fillRect(x - 10, y - h + 14, 20, h - 14); // a lit window
      y -= h;
      S.fill(ctx, '#b8323a', (c) => { // a roof with upturned tips
        c.moveTo(x - w / 2 - 40, y + 6);
        c.quadraticCurveTo(x - w / 2, y + 4, x - w / 2 + 10, y - 16);
        c.lineTo(x + w / 2 - 10, y - 16);
        c.quadraticCurveTo(x + w / 2, y + 4, x + w / 2 + 40, y + 6);
      });
      y -= 16;
    }
    ctx.fillStyle = '#f2b544';
    ctx.fillRect(x - 3, y - 50, 6, 50); // the spire
    S.fill(ctx, '#f2b544', (c) => c.arc(x, y - 52, 8, 0, TAU));
  }

  function railing(ctx, v) {
    ctx.fillStyle = '#8c2a2a';
    for (const x of S.across(v, 110, 30)) ctx.fillRect(x, G - 70, 16, 70);
    ctx.fillRect(-v.x, G - 74, v.w, 10);
    ctx.fillRect(-v.x, G - 34, v.w, 8);
  }

  // The 12 signs as gold marks round the ring on the floor.
  function zodiacRing(ctx) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      S.fill(ctx, 'rgba(242, 181, 68, 0.6)', (c) => c.arc(W / 2 + Math.cos(a) * 420, G + 55 + Math.sin(a) * 38, 6, 0, TAU));
    }
  }

  AR.addStage({
    id: 'temple',
    name: 'Zodiac Temple',
    platform: { top: '#f2b544', side: '#8a6a7c', under: '#4a3a50' }, // stone with gold trim
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#0b0d2e'], [0.6, '#2a1850'], [1, '#5a2a5e']]);
      ctx.fillStyle = '#fff6d8';
      for (let i = 0; i < STARS; i++) {
        const r = S.jitter(i, 9) < 0.15 ? 2.5 : 1.3;
        ctx.fillRect(-v.x + S.jitter(i, 1) * v.w, -v.y + S.jitter(i, 2) * (v.y + G - 220), r, r);
      }
      S.disc(ctx, W * 0.36, 215, 52, '#fff4d6', 'rgba(255, 240, 200, 0.18)');
      S.hills(ctx, v, '#1c1238', G - 110, 90, 3);
      pagoda(ctx, W * 0.74);
      railing(ctx, v);
      ctx.strokeStyle = '#2b0f15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = -v.x; x <= W + v.x; x += 20) ctx.lineTo(x, lanternY(x) - 22); // the lantern string
      ctx.stroke();
      S.floor(ctx, v, { top: '#7a6a7c', bottom: '#3b2e40', rim: '#5a4a5e', ring: 'rgba(242, 181, 68, 0.45)' });
      ctx.fillStyle = 'rgba(43, 15, 21, 0.25)';
      for (const x of S.across(v, 160, 0)) ctx.fillRect(x, G, 3, 120); // stone tiles
      zodiacRing(ctx);
    },
    // Lanterns glow and flicker; fireflies drift.
    ambient(ctx, t, v) {
      for (const x of S.across(v, 200, 100)) {
        const y = lanternY(x);
        const glow = 0.25 + 0.1 * Math.sin(t / 12 + x);
        S.fill(ctx, `rgba(255, 170, 80, ${glow})`, (c) => c.arc(x, y, 34, 0, TAU));
        S.fill(ctx, '#d8343a', (c) => c.ellipse(x, y, 16, 20, 0, 0, TAU));
        ctx.fillStyle = '#f2b544';
        ctx.fillRect(x - 10, y - 22, 20, 5);
        ctx.fillRect(x - 10, y + 17, 20, 5);
      }
      for (let i = 0; i < 16; i++) {
        const x = S.wrap(S.jitter(i, 3) * v.w + Math.sin(t / 70 + i) * 60, v, 10);
        const y = G - 60 - S.jitter(i, 4) * 220 + Math.cos(t / 50 + i * 2) * 20;
        S.fill(ctx, `rgba(255, 240, 140, ${0.4 + 0.4 * Math.sin(t / 15 + i)})`, (c) => c.arc(x, y, 3, 0, TAU));
      }
    },
  });
})(window.AR = window.AR || {});
