// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Visual effects: spark bursts and flash rings where hits land, and pop-up
// words ("GUARD BREAK!", "FIRST HIT!"). Purely for looks: nothing here
// changes the fight.
(function (AR) {
  'use strict';

  const STYLES = Object.freeze({
    hit: { color: '#fff3b0', count: 9, speed: 6, ring: 34 },
    heavy: { color: '#ffd23c', count: 14, speed: 9, ring: 50 },
    block: { color: '#7fd8ff', count: 6, speed: 4, ring: 26 },
    break: { color: '#5ad8ff', count: 22, speed: 11, ring: 80 },
    ko: { color: '#ff8a5a', count: 30, speed: 13, ring: 110 },
    finisher: { color: '#ffd23c', count: 40, speed: 15, ring: 170 }, // its colour is the finisher's own
  });
  const SPARK_LIFE = 16;
  const RING_LIFE = 12;
  const LABEL_LIFE = 50;
  const LABEL_APART = 220; // labels closer than this across may overlap (stacked instead)

  AR.EFFECT_STYLES = STYLES;

  AR.createEffects = function (rand = Math.random) {
    let sparks = [];
    let rings = [];
    let labels = [];

    return {
      get count() { return sparks.length + rings.length + labels.length; },

      // color: instead of the style's own colour.
      burst(x, y, style = 'hit', color = null) {
        const s = color ? { ...STYLES[style], color } : STYLES[style];
        for (let i = 0; i < s.count; i++) {
          const angle = rand() * Math.PI * 2;
          const speed = s.speed * (0.5 + rand() * 0.7);
          sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: SPARK_LIFE, color: s.color });
        }
        rings.push({ x, y, size: s.ring, life: RING_LIFE, color: s.color });
      },

      // Words that pop up, float and fade (e.g. GUARD BREAK!, FIRST HIT!).
      // A new one over a label still showing there goes just above it, so two can be read.
      label(x, y, text, { color = '#5ad8ff', size = 40 } = {}) {
        let top = y;
        const clash = () => labels.find((l) => Math.abs(l.x - x) < LABEL_APART && Math.abs(l.y - top) < (l.size + size) / 2);
        for (let l = clash(), n = 0; l && n < labels.length; l = clash(), n++) top = l.y - (l.size + size) / 2 - 4;
        labels.push({ x, y: top, text, color, size, life: LABEL_LIFE });
      },

      update() {
        for (const l of labels) { l.y -= 1; l.life--; }
        labels = labels.filter((l) => l.life > 0);
        for (const p of sparks) { p.x += p.vx; p.y += p.vy; p.vx *= 0.86; p.vy *= 0.86; p.life--; }
        for (const r of rings) r.life--;
        sparks = sparks.filter((p) => p.life > 0);
        rings = rings.filter((r) => r.life > 0);
      },

      clear() { sparks = []; rings = []; labels = []; },

      // Moves every effect dx along the fight's line (walking round in 3D slides the line).
      shift(dx) { for (const e of [...sparks, ...rings, ...labels]) e.x += dx; },

      draw(ctx) { this.drawEach(ctx, (x, y, drawIt) => drawIt()); },

      // Draws every effect through around(x, y, drawIt, kind): it calls drawIt()
      // to draw the effect at its place (x, y), after moving the picture there
      // (the first-person view shrinks far-away sparks). kind: 'ring', 'spark' or 'label'.
      drawEach(ctx, around) {
        ctx.lineCap = 'round';
        for (const r of rings) {
          around(r.x, r.y, () => {
            const t = 1 - r.life / RING_LIFE; // 0 -> 1 as it grows and fades
            ctx.globalAlpha = 1 - t;
            ctx.strokeStyle = r.color;
            ctx.lineWidth = 6 * (1 - t) + 1;
            ctx.beginPath();
            ctx.arc(r.x, r.y, r.size * (0.3 + t), 0, Math.PI * 2);
            ctx.stroke();
          }, 'ring');
        }
        for (const p of sparks) {
          around(p.x, p.y, () => {
            ctx.globalAlpha = p.life / SPARK_LIFE;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 2, p.y - p.vy * 2); // streak along its path
            ctx.stroke();
          }, 'spark');
        }
        for (const l of labels) {
          around(l.x, l.y, () => {
            ctx.globalAlpha = Math.min(1, l.life / 15);
            AR.draw.text(ctx, l.text, l.x, l.y, { size: l.size, fill: l.color });
          }, 'label');
        }
        ctx.globalAlpha = 1;
      },
    };
  };
})(window.AR = window.AR || {});
