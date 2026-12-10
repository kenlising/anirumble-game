// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Drawing helpers shared by the arena, fighters and UI.
(function (AR) {
  'use strict';

  const FONT = '"Arial Black", Impact, sans-serif';
  const OUTLINE = '#2b0f15';

  // Fill the path drawn by build(ctx), then give it the game's dark outline.
  function shape(ctx, fill, build, lineWidth = 4) {
    ctx.beginPath();
    build(ctx);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }

  // A thick outlined line (limbs, tails): dark stroke first, colour on top.
  function stroke(ctx, color, width, build) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [c, w] of [[OUTLINE, width + 8], [color, width]]) {
      ctx.beginPath();
      build(ctx);
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }

  AR.draw = Object.freeze({
    OUTLINE,
    shape,
    stroke,

    circle(ctx, x, y, r, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    },

    ellipse: (ctx, x, y, rx, ry, fill, rot = 0) =>
      shape(ctx, fill, (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)),

    poly: (ctx, points, fill) => shape(ctx, fill, (c) => {
      c.moveTo(points[0][0], points[0][1]);
      for (const [x, y] of points.slice(1)) c.lineTo(x, y);
      c.closePath();
    }),

    line: (ctx, x1, y1, x2, y2, color, width) => stroke(ctx, color, width, (c) => {
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
    }),

    // A thin line with no outline (whiskers, gill slits).
    hair: (ctx, x1, y1, x2, y2, color, width = 1.6) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    },

    // Dark see-through box with rounded corners, behind menu text.
    panel: (ctx, x, y, w, h, fill = 'rgba(43, 15, 21, 0.72)') =>
      shape(ctx, fill, (c) => c.roundRect(x, y, w, h, 16)),

    // Soft ground shadow that shrinks as the owner rises into the air.
    shadow(ctx, x, groundY, width, height) {
      const s = Math.max(0.4, 1 - height / 400);
      ctx.fillStyle = 'rgba(30, 10, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, groundY + 4, (width / 2) * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    },

    // A fill bar (health, meter, cooldowns). `trail` is a second, lagging
    // ratio drawn behind the fill to show recent damage. `fromRight` mirrors it.
    bar(ctx, x, y, w, h, ratio, { fill, trail = 0, fromRight = false }) {
      const part = (r, color) => {
        const pw = w * Math.max(0, Math.min(1, r));
        ctx.fillStyle = color;
        ctx.fillRect(fromRight ? x + w - pw : x, y, pw, h);
      };
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
      part(1, '#4a2a35');
      part(trail, '#ff5a3c');
      part(ratio, fill);
    },

    // Split text into lines of at most `max` characters, breaking between words.
    wrap(str, max) {
      const lines = [];
      for (const word of str.split(' ')) {
        const last = lines.length - 1;
        if (last >= 0 && (lines[last] + ' ' + word).length <= max) lines[last] += ' ' + word;
        else lines.push(word);
      }
      return lines;
    },

    // A see-through colour over the whole visible screen (js/core/view.js),
    // e.g. to darken the game behind a menu.
    cover(ctx, fill) {
      const v = AR.view;
      ctx.fillStyle = fill;
      ctx.fillRect(-v.x, -v.y, v.w, v.h);
    },

    // Chunky outlined text, the game's lettering style.
    text(ctx, str, x, y, { size = 24, fill = '#ffe9a8', stroke = OUTLINE, align = 'center' } = {}) {
      ctx.font = `900 ${size}px ${FONT}`;
      ctx.textAlign = align;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size / 9);
      ctx.strokeStyle = stroke;
      ctx.strokeText(str, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(str, x, y);
    },
  });
})(window.AR = window.AR || {});
