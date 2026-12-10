// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Painting helpers shared by the stages (js/world/stages/): sky, hills, sun or
// moon, and the floor. Stages paint once onto a hidden canvas (js/world/arena.js),
// so these favour simple flat shapes. v is the view (js/core/view.js): on wide
// or tall screens a stage carries on past the 1280x720 game, from -v.x to W + v.x.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y: G } = AR.config;
  const TAU = Math.PI * 2;

  // Fill one path in a flat colour (no outline: the outline is for fighters).
  function fill(ctx, color, build) {
    ctx.fillStyle = color;
    ctx.beginPath();
    build(ctx);
    ctx.fill();
  }

  AR.scenery = Object.freeze({
    fill,

    // A sky from the top of the game down to the floor. stops: [[0..1, colour], ...].
    // Above the game (tall screens) it carries on in the first colour.
    sky(ctx, v, stops) {
      ctx.fillStyle = stops[0][1];
      ctx.fillRect(-v.x, -v.y, v.w, v.y);
      const sky = ctx.createLinearGradient(0, 0, 0, G);
      for (const [at, color] of stops) sky.addColorStop(at, color);
      ctx.fillStyle = sky;
      ctx.fillRect(-v.x, 0, v.w, G);
    },

    // A sun or moon with a soft glow around it.
    disc(ctx, x, y, r, color, glow) {
      if (glow) fill(ctx, glow, (c) => c.arc(x, y, r * 1.75, 0, TAU));
      fill(ctx, color, (c) => c.arc(x, y, r, 0, TAU));
    },

    // Rolling hills across the whole view: `waves` humps over the game's width.
    hills(ctx, v, color, baseY, amp, waves) {
      fill(ctx, color, (c) => {
        c.moveTo(-v.x, G);
        for (let x = -v.x; x <= W + v.x + 20; x += 20) {
          c.lineTo(x, baseY - Math.sin((x / W) * Math.PI * waves) ** 2 * amp);
        }
        c.lineTo(W + v.x + 20, G);
      });
    },

    // Every `step` pixels across the view (for posts, trees, tiles...).
    across(v, step, start = 0) {
      const xs = [];
      for (let x = start - Math.ceil(v.x / step) * step; x < W + v.x; x += step) xs.push(x);
      return xs;
    },

    // The floor the fighters stand on: a gradient, a rim along its edge, and a
    // faint ring in the middle. Below the game (tall screens) it carries on.
    floor(ctx, v, { top, bottom, rim, ring = 'rgba(255, 230, 180, 0.25)' }) {
      const ground = ctx.createLinearGradient(0, G, 0, H);
      ground.addColorStop(0, top);
      ground.addColorStop(1, bottom);
      ctx.fillStyle = ground;
      ctx.fillRect(-v.x, G, v.w, H - G);
      ctx.fillStyle = bottom;
      ctx.fillRect(-v.x, H, v.w, v.y);
      ctx.fillStyle = rim;
      ctx.fillRect(-v.x, G, v.w, 6);
      ctx.strokeStyle = ring;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(W / 2, G + 55, 420, 38, 0, 0, TAU);
      ctx.stroke();
    },

    // The floating platforms (AR.config.PLATFORMS), in the stage's own colours:
    // a slab with a bright top edge, a darker underside and a dark outline so
    // they read clearly against any background.
    platforms(ctx, { top, side, under, outline = '#2b0f15' }) {
      for (const p of AR.config.PLATFORMS) {
        const w = p.x2 - p.x1;
        ctx.fillStyle = outline;
        ctx.fillRect(p.x1 - 3, p.y - 3, w + 6, 27);
        ctx.fillStyle = side;
        ctx.fillRect(p.x1, p.y, w, 21);
        ctx.fillStyle = top;
        ctx.fillRect(p.x1, p.y, w, 7);
        ctx.fillStyle = under;
        ctx.fillRect(p.x1, p.y + 15, w, 6);
        for (let x = p.x1 + 40; x < p.x2 - 20; x += 60) ctx.fillRect(x, p.y + 7, 3, 8); // planks / blocks
      }
    },

    // A repeatable "random" number from 0 to 1 for item i (stars, snowflakes...),
    // so a stage looks the same every time it is painted.
    jitter: (i, salt = 1) => {
      const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
      return s - Math.floor(s);
    },

    // Wraps x into the view's width (things that drift across and come round again).
    wrap: (x, v, margin = 60) => {
      const span = v.w + margin * 2;
      return ((((x + v.x + margin) % span) + span) % span) - v.x - margin;
    },
  });

  // Each stage file adds itself here; js/world/stages.js looks them up.
  AR.addStage = (stage) => { AR.STAGES = Object.freeze([...(AR.STAGES || []), Object.freeze(stage)]); };
})(window.AR = window.AR || {});
