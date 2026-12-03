// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The barnyard arena. Painted once onto a hidden canvas, then copied each frame
// (much faster than redrawing every hill and fence post 60 times a second).
// It fills the whole view (js/core/view.js): on wide or tall screens the sky,
// hills, fence and floor simply carry on past the 1280x720 game. It is painted
// again only when the view's size changes.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y: G } = AR.config;

  // v: the view. Everything is painted from its left edge (-v.x) to its right (W + v.x).
  function paintSky(ctx, v) {
    ctx.fillStyle = '#3b2a6b'; // above the game on tall screens
    ctx.fillRect(-v.x, -v.y, v.w, v.y);
    const sky = ctx.createLinearGradient(0, 0, 0, G);
    sky.addColorStop(0, '#3b2a6b');
    sky.addColorStop(0.55, '#e86a4a');
    sky.addColorStop(1, '#ffc56b');
    ctx.fillStyle = sky;
    ctx.fillRect(-v.x, 0, v.w, G);

    ctx.fillStyle = 'rgba(255, 236, 170, 0.35)'; // sun glow
    ctx.beginPath(); ctx.arc(W * 0.7, G - 170, 140, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0b8';                    // sun
    ctx.beginPath(); ctx.arc(W * 0.7, G - 170, 80, 0, Math.PI * 2); ctx.fill();
  }

  function paintHills(ctx, v, color, baseY, amp, waves) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-v.x, G);
    for (let x = -v.x; x <= W + v.x + 20; x += 20) {
      ctx.lineTo(x, baseY - Math.sin((x / W) * Math.PI * waves) ** 2 * amp);
    }
    ctx.lineTo(W + v.x + 20, G);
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

  function paintFence(ctx, v) {
    ctx.fillStyle = '#7a4a2a';
    for (let x = 10 - Math.ceil(v.x / 90) * 90; x < W + v.x; x += 90) ctx.fillRect(x, G - 90, 14, 90);
    ctx.fillRect(-v.x, G - 75, v.w, 10);
    ctx.fillRect(-v.x, G - 40, v.w, 10);
  }

  function paintFloor(ctx, v) {
    const dirt = ctx.createLinearGradient(0, G, 0, H);
    dirt.addColorStop(0, '#a5673a');
    dirt.addColorStop(1, '#5c3519');
    ctx.fillStyle = dirt;
    ctx.fillRect(-v.x, G, v.w, H - G);
    ctx.fillStyle = '#5c3519'; // below the game on tall screens
    ctx.fillRect(-v.x, H, v.w, v.y);
    ctx.fillStyle = '#6e4122'; // rim shadow along the floor edge
    ctx.fillRect(-v.x, G, v.w, 6);
    ctx.strokeStyle = 'rgba(255, 230, 180, 0.25)'; // ring markings
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(W / 2, G + 55, 420, 38, 0, 0, Math.PI * 2); ctx.stroke();
  }

  AR.createArena = function (doc = document) {
    const layer = doc.createElement('canvas');
    let painted = null; // the view size the layer was painted for

    function paint(v) {
      layer.width = v.w;
      layer.height = v.h;
      const ctx = layer.getContext('2d');
      ctx.translate(v.x, v.y);
      paintSky(ctx, v);
      paintHills(ctx, v, '#7c3f5e', G - 120, 90, 3);
      paintHills(ctx, v, '#4f6b3a', G - 60, 70, 2);
      paintBarn(ctx, 140, G - 200);
      paintFence(ctx, v);
      paintFloor(ctx, v);
      painted = `${v.w}x${v.h}`;
    }

    return {
      draw(target) {
        const v = AR.view;
        if (painted !== `${v.w}x${v.h}`) paint(v);
        target.drawImage(layer, -v.x, -v.y);
      },
    };
  };
})(window.AR = window.AR || {});
