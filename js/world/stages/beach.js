// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Sunny Beach. A palm tree, a striped umbrella and the sea, with clouds
// drifting by and the water sparkling.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const SEA_TOP = G - 150;
  const CLOUDS = [[0, 90, 1], [520, 150, 0.8], [900, 70, 1.2]]; // [x, y, size]

  function paintSea(ctx, v) {
    const sea = ctx.createLinearGradient(0, SEA_TOP, 0, G);
    sea.addColorStop(0, '#2a7fc9');
    sea.addColorStop(1, '#5cc6ec');
    ctx.fillStyle = sea;
    ctx.fillRect(-v.x, SEA_TOP, v.w, G - SEA_TOP);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(-v.x, SEA_TOP, v.w, 3); // the horizon
    S.fill(ctx, '#3f8a5a', (c) => c.ellipse(W * 0.86, SEA_TOP + 2, 120, 26, 0, Math.PI, 0)); // a far island
  }

  function paintPalm(ctx, x) {
    ctx.strokeStyle = '#8a5a32';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, G);
    ctx.quadraticCurveTo(x - 10, G - 150, x + 50, G - 270);
    ctx.stroke();
    for (const [dx, dy, rot] of [[-50, 10, -0.5], [60, 15, 0.5], [-20, -20, -1.2], [35, -22, 1.1], [5, 25, 0]]) {
      S.fill(ctx, '#3e9b4a', (c) => c.ellipse(x + 50 + dx, G - 270 + dy, 70, 16, rot, 0, Math.PI * 2));
    }
    for (const dx of [-8, 10]) S.fill(ctx, '#6b4423', (c) => c.arc(x + 50 + dx, G - 258, 9, 0, Math.PI * 2));
  }

  function paintUmbrella(ctx, x) {
    ctx.strokeStyle = '#efe6d8';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x, G); ctx.lineTo(x + 20, G - 170); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      S.fill(ctx, i % 2 ? '#fff5e8' : '#ef4b4b', (c) => {
        c.moveTo(x + 20, G - 190);
        c.arc(x + 20, G - 150, 90, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6);
      });
    }
  }

  function cloud(ctx, x, y, size) {
    for (const [dx, dy, r] of [[0, 0, 26], [28, -12, 32], [60, 0, 26], [30, 8, 24]]) {
      S.fill(ctx, 'rgba(255, 255, 255, 0.85)', (c) => c.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2));
    }
  }

  AR.addStage({
    id: 'beach',
    name: 'Sunny Beach',
    platform: { kind: 'driftwood', top: '#e8cfa4', side: '#b08a5e', under: '#7a5a38' },
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#2f8fe0'], [0.6, '#7cc8ff'], [1, '#d8f1ff']]);
      S.disc(ctx, W * 0.62, 200, 50, '#fff6c8', 'rgba(255, 250, 210, 0.4)');
      paintSea(ctx, v);
      paintPalm(ctx, 170);
      paintUmbrella(ctx, W - 200);
      S.floor(ctx, v, { top: '#f3d796', bottom: '#d4a55e', rim: '#e3bd76', ring: 'rgba(160, 110, 50, 0.25)' });
      for (const [x, y] of [[420, G + 70], [860, G + 95], [1020, G + 40]]) {
        S.fill(ctx, '#f7c6b8', (c) => c.ellipse(x, y, 9, 6, 0, 0, Math.PI * 2)); // shells
      }
    },
    // Clouds drift by; the sea sparkles.
    ambient(ctx, t, v) {
      for (const [x, y, size] of CLOUDS) cloud(ctx, S.wrap(x + t * 0.25 * size, v, 140), y, size);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      for (let i = 0; i < 14; i++) {
        if ((t + i * 23) % 90 > 45) continue;
        const x = S.wrap(S.jitter(i, 3) * W, v);
        ctx.fillRect(x, SEA_TOP + 12 + S.jitter(i, 4) * (G - SEA_TOP - 24), 18, 2);
      }
    },
  });
})(window.AR = window.AR || {});
