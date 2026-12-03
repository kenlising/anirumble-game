// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The barnyard arena. Painted once onto a hidden canvas, then copied each frame
// (much faster than redrawing every hill and fence post 60 times a second).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y: G } = AR.config;

  function paintSky(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, G);
    sky.addColorStop(0, '#3b2a6b');
    sky.addColorStop(0.55, '#e86a4a');
    sky.addColorStop(1, '#ffc56b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, G);

    ctx.fillStyle = 'rgba(255, 236, 170, 0.35)'; // sun glow
    ctx.beginPath(); ctx.arc(W * 0.7, G - 170, 140, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0b8';                    // sun
    ctx.beginPath(); ctx.arc(W * 0.7, G - 170, 80, 0, Math.PI * 2); ctx.fill();
  }

  function paintHills(ctx, color, baseY, amp, waves) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, G);
    for (let x = 0; x <= W; x += 20) {
      ctx.lineTo(x, baseY - Math.sin((x / W) * Math.PI * waves) ** 2 * amp);
    }
    ctx.lineTo(W, G);
    ctx.fill();
  }

  function paintBarn(ctx, x, y) {
    ctx.fillStyle = '#5a1f2a';
    ctx.fillRect(x, y, 150, 110);
    ctx.beginPath(); // roof
    ctx.moveTo(x - 15, y); ctx.lineTo(x + 75, y - 60); ctx.lineTo(x + 165, y);
    ctx.fill();
    ctx.strokeStyle = '#2b0f15';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 50, y + 45, 50, 65); // door
    ctx.beginPath(); ctx.moveTo(x + 50, y + 45); ctx.lineTo(x + 100, y + 110); ctx.stroke();
  }

  function paintFence(ctx) {
    ctx.fillStyle = '#7a4a2a';
    for (let x = 10; x < W; x += 90) ctx.fillRect(x, G - 90, 14, 90);
    ctx.fillRect(0, G - 75, W, 10);
    ctx.fillRect(0, G - 40, W, 10);
  }

  function paintFloor(ctx) {
    const dirt = ctx.createLinearGradient(0, G, 0, H);
    dirt.addColorStop(0, '#a5673a');
    dirt.addColorStop(1, '#5c3519');
    ctx.fillStyle = dirt;
    ctx.fillRect(0, G, W, H - G);
    ctx.fillStyle = '#6e4122'; // rim shadow along the floor edge
    ctx.fillRect(0, G, W, 6);
    ctx.strokeStyle = 'rgba(255, 230, 180, 0.25)'; // ring markings
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(W / 2, G + 55, 420, 38, 0, 0, Math.PI * 2); ctx.stroke();
  }

  AR.createArena = function (doc = document) {
    const layer = doc.createElement('canvas');
    layer.width = W;
    layer.height = H;
    const ctx = layer.getContext('2d');
    paintSky(ctx);
    paintHills(ctx, '#7c3f5e', G - 120, 90, 3);
    paintHills(ctx, '#4f6b3a', G - 60, 70, 2);
    paintBarn(ctx, 140, G - 200);
    paintFence(ctx);
    paintFloor(ctx);

    return {
      draw(target) { target.drawImage(layer, 0, 0); },
    };
  };
})(window.AR = window.AR || {});
