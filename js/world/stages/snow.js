// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Snowy Peak. Snow-capped mountains and pine trees, with snow falling.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const FLAKES = 70;

  // A mountain with a snowy cap: peak at (x, top), base half-width w.
  function mountain(ctx, x, top, w, color) {
    const base = G - 40;
    S.fill(ctx, color, (c) => { c.moveTo(x - w, base); c.lineTo(x, top); c.lineTo(x + w, base); });
    const cap = (base - top) * 0.28;
    const capW = (w * cap) / (base - top);
    S.fill(ctx, '#f4f8ff', (c) => {
      c.moveTo(x - capW, top + cap);
      c.lineTo(x, top);
      c.lineTo(x + capW, top + cap);
      c.lineTo(x + capW * 0.4, top + cap * 0.8);
      c.lineTo(x, top + cap * 1.05);
      c.lineTo(x - capW * 0.5, top + cap * 0.8);
    });
  }

  function pine(ctx, x, size) {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x - 6 * size, G - 22 * size, 12 * size, 22 * size);
    for (let i = 0; i < 3; i++) {
      const y = G - 20 * size - i * 32 * size;
      const w = (46 - i * 10) * size;
      S.fill(ctx, '#2e5a48', (c) => { c.moveTo(x - w, y); c.lineTo(x, y - 52 * size); c.lineTo(x + w, y); });
      S.fill(ctx, '#f4f8ff', (c) => { c.moveTo(x - w * 0.3, y - 36 * size); c.lineTo(x, y - 52 * size); c.lineTo(x + w * 0.3, y - 36 * size); });
    }
  }

  AR.addStage({
    id: 'snow',
    name: 'Snowy Peak',
    platform: { top: '#ffffff', side: '#a9d4ef', under: '#6f9cc4' }, // ice ledges
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#5d7fb8'], [0.6, '#b8d3f0'], [1, '#eaf4ff']]);
      S.disc(ctx, W * 0.6, 175, 38, '#fffbea', 'rgba(255, 255, 240, 0.35)');
      for (const x of S.across(v, 520, 160)) mountain(ctx, x, G - 400, 330, '#8ea3c4');
      for (const x of S.across(v, 460, 420)) mountain(ctx, x, G - 280, 260, '#6f86ab');
      S.hills(ctx, v, '#e6eef9', G - 30, 40, 4);
      for (const [i, x] of S.across(v, 230, 60).entries()) pine(ctx, x, 0.8 + S.jitter(i, 7) * 0.6);
      S.floor(ctx, v, { top: '#f4f8ff', bottom: '#c4d3ea', rim: '#d5e2f3', ring: 'rgba(110, 140, 190, 0.3)' });
    },
    // Snow falling, swaying a little.
    ambient(ctx, t, v) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      const fall = H + v.y * 2 + 20;
      for (let i = 0; i < FLAKES; i++) {
        const speed = 0.6 + S.jitter(i, 1) * 1.2;
        const y = ((S.jitter(i, 2) * fall + t * speed) % fall) - v.y - 10;
        const x = S.wrap(S.jitter(i, 5) * v.w + Math.sin(t / 40 + i) * 18, v, 10);
        const r = 1.5 + S.jitter(i, 6) * 2.5;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    },
  });
})(window.AR = window.AR || {});
