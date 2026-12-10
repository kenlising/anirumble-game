// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Stage: Coral Reef, under the sea. Light shining down, corals and seaweed,
// bubbles rising and little fish swimming by.
(function (AR) {
  'use strict';

  const { GROUND_Y: G } = AR.config;
  const S = AR.scenery;
  const TAU = Math.PI * 2;
  const BUBBLES = 26;
  const FISH = [[0, 250, 1.2, '#ffd23c'], [400, 340, -0.9, '#ff7aa8'], [800, 220, 0.7, '#7af0ff']]; // [x, y, speed, colour]

  function rays(ctx, v) {
    for (let i = 0; i < 6; i++) {
      const x = -v.x + (i + 0.5) * (v.w / 6);
      S.fill(ctx, 'rgba(255, 255, 255, 0.07)', (c) => {
        c.moveTo(x - 30, -v.y); c.lineTo(x + 30, -v.y); c.lineTo(x + 140, G); c.lineTo(x + 20, G);
      });
    }
  }

  function branchCoral(ctx, x, color) {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 12;
    for (const [dx, h] of [[-30, 70], [0, 110], [28, 85]]) {
      ctx.beginPath();
      ctx.moveTo(x, G);
      ctx.quadraticCurveTo(x + dx * 0.3, G - h * 0.6, x + dx, G - h);
      ctx.stroke();
    }
  }

  function seaweed(ctx, x, h) {
    ctx.strokeStyle = '#2fa36b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, G);
    ctx.bezierCurveTo(x - 25, G - h * 0.3, x + 25, G - h * 0.6, x, G - h);
    ctx.stroke();
  }

  function fish(ctx, x, y, dir, color) {
    S.fill(ctx, color, (c) => c.ellipse(x, y, 18, 10, 0, 0, TAU));
    S.fill(ctx, color, (c) => { c.moveTo(x - dir * 14, y); c.lineTo(x - dir * 30, y - 10); c.lineTo(x - dir * 30, y + 10); });
    S.fill(ctx, '#2b0f15', (c) => c.arc(x + dir * 9, y - 2, 2.5, 0, TAU));
  }

  AR.addStage({
    id: 'reef',
    name: 'Coral Reef',
    platform: { top: '#ffb3a8', side: '#e0706a', under: '#9a3f4a' }, // coral shelves
    paint(ctx, v) {
      S.sky(ctx, v, [[0, '#4fd0e8'], [0.5, '#1b8fbf'], [1, '#0d5a8a']]);
      rays(ctx, v);
      S.hills(ctx, v, '#0f4c73', G - 90, 80, 3);
      for (const [i, x] of S.across(v, 260, 80).entries()) {
        seaweed(ctx, x, 120 + S.jitter(i, 2) * 80);
        if (i % 2) branchCoral(ctx, x + 110, i % 4 === 1 ? '#ff7aa8' : '#c68cff');
        else S.fill(ctx, '#ff9f43', (c) => c.ellipse(x + 120, G, 46, 34, 0, Math.PI, 0)); // brain coral
      }
      S.floor(ctx, v, { top: '#e8d49a', bottom: '#b39558', rim: '#cdb77c', ring: 'rgba(90, 70, 30, 0.25)' });
    },
    // Bubbles rise; fish swim across.
    ambient(ctx, t, v) {
      const rise = G + v.y + 20;
      for (let i = 0; i < BUBBLES; i++) {
        const y = G - ((S.jitter(i, 2) * rise + t * (0.5 + S.jitter(i, 1))) % rise);
        const x = S.wrap(S.jitter(i, 5) * v.w + Math.sin(t / 30 + i) * 8, v, 10);
        ctx.strokeStyle = 'rgba(220, 250, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 3 + S.jitter(i, 6) * 5, 0, TAU);
        ctx.stroke();
      }
      for (const [x, y, speed, color] of FISH) {
        fish(ctx, S.wrap(x + t * speed, v, 40), y + Math.sin(t / 25 + x) * 8, Math.sign(speed), color);
      }
    },
  });
})(window.AR = window.AR || {});
