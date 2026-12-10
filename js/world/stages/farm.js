// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Sunset Farm, the original barnyard at sunset.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y: G } = AR.config;
  const S = AR.scenery;

  function paintBarn(ctx, x, y) {
    ctx.fillStyle = '#5a1f2a';
    ctx.fillRect(x, y, 150, 110);
    S.fill(ctx, '#5a1f2a', (c) => { c.moveTo(x - 15, y); c.lineTo(x + 75, y - 60); c.lineTo(x + 165, y); }); // roof
    ctx.strokeStyle = '#2b0f15';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 50, y + 45, 50, 65); // door
    ctx.beginPath(); ctx.moveTo(x + 50, y + 45); ctx.lineTo(x + 100, y + 110); ctx.stroke();
  }

  function paintFence(ctx, v) {
    ctx.fillStyle = '#7a4a2a';
    for (const x of S.across(v, 90, 10)) ctx.fillRect(x, G - 90, 14, 90);
    ctx.fillRect(-v.x, G - 75, v.w, 10);
    ctx.fillRect(-v.x, G - 40, v.w, 10);
  }

  AR.addStage({
    id: 'farm',
    name: 'Sunset Farm',
    platform: { top: '#d9a066', side: '#9a5f33', under: '#5c3519' }, // wooden planks
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#3b2a6b'], [0.55, '#e86a4a'], [1, '#ffc56b']]);
      S.disc(ctx, W * 0.7, G - 170, 80, '#fff0b8', 'rgba(255, 236, 170, 0.35)');
      S.hills(ctx, v, '#7c3f5e', G - 120, 90, 3);
      S.hills(ctx, v, '#4f6b3a', G - 60, 70, 2);
      paintBarn(ctx, 140, G - 200);
      paintFence(ctx, v);
      S.floor(ctx, v, { top: '#a5673a', bottom: '#5c3519', rim: '#6e4122' });
    },
  });
})(window.AR = window.AR || {});
