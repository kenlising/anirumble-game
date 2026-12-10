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

    // The floating platforms (AR.config.PLATFORMS), in the stage's own style
    // (look.kind: planks, driftwood, ice, stone or coral) and colours: a slab with
    // a bright top edge, a darker underside and a dark outline so they read
    // clearly against any background, plus that style's details.
    platforms(ctx, look) {
      const { top, side, under, outline = '#2b0f15' } = look;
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
        (PLATFORM_DETAILS[look.kind] || PLATFORM_DETAILS.planks)(ctx, p, look, outline);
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

  // Each platform style's details, drawn on the plain slab (p: the platform).
  const PLATFORM_DETAILS = {
    planks(ctx, p, { under }) { // board gaps with a nail each side
      ctx.fillStyle = under;
      for (let x = p.x1 + 40; x < p.x2 - 20; x += 60) {
        ctx.fillRect(x, p.y + 7, 3, 8);
        ctx.fillRect(x - 8, p.y + 9, 2, 2);
        ctx.fillRect(x + 9, p.y + 9, 2, 2);
      }
    },
    driftwood(ctx, p, { side, under }, outline) { // rounded log ends and rope ties
      for (const x of [p.x1, p.x2]) AR.draw.circle(ctx, x, p.y + 10, 11, outline);
      for (const x of [p.x1, p.x2]) AR.draw.circle(ctx, x, p.y + 10, 8, side);
      ctx.fillStyle = under;
      for (const x of [p.x1 + 30, p.x2 - 36]) ctx.fillRect(x, p.y, 6, 21);
    },
    ice(ctx, p, { side }) { // icicles hanging under
      ctx.fillStyle = side;
      for (let x = p.x1 + 12, i = 0; x < p.x2 - 8; x += 26, i++) {
        ctx.beginPath();
        ctx.moveTo(x - 5, p.y + 21);
        ctx.lineTo(x + 5, p.y + 21);
        ctx.lineTo(x, p.y + 30 + (i % 3) * 6);
        ctx.fill();
      }
    },
    stone(ctx, p, { under }) { // block seams
      ctx.fillStyle = under;
      for (let x = p.x1 + 50; x < p.x2 - 20; x += 50) ctx.fillRect(x, p.y + 7, 3, 14);
    },
    coral(ctx, p, { top, under }) { // bumps on top and little branches under
      for (let x = p.x1 + 14, i = 0; x < p.x2 - 8; x += 34, i++) AR.draw.circle(ctx, x, p.y + 1, 6 + (i % 2) * 2, top);
      ctx.fillStyle = under;
      for (let x = p.x1 + 30; x < p.x2 - 20; x += 56) ctx.fillRect(x, p.y + 21, 4, 10);
    },
  };

  // Each stage file adds itself here; js/world/stages.js looks them up.
  AR.addStage = (stage) => { AR.STAGES = Object.freeze([...(AR.STAGES || []), Object.freeze(stage)]); };
})(window.AR = window.AR || {});
