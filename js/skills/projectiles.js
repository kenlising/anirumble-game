// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Projectiles: eggs, venom, quills, ground shockwaves, fireballs, banana peels,
// sound blasts, gusts of wind, water drops, bubbles, waves, arrows, sheep, spirit
// wolves and the Dragon's pearl (which steers after its target: chase, speed, steer).
// (x, y) is the centre. They vanish when they hit, land, leave the arena or expire,
// except ones that rest (a banana peel): those lie on the floor until they expire.
(function (AR) {
  'use strict';

  const { WIDTH, GROUND_Y } = AR.config;
  const D = AR.draw;

  AR.createProjectile = (p) => ({ vy: 0, gravity: 0, w: 20, h: 20, life: 120, dead: false, ...p });

  AR.projectileBox = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h });

  AR.updateProjectile = function (p) {
    // ax: a push sideways each frame (a bubble that turns round), up to maxSpeed.
    if (p.ax) p.vx = Math.max(-p.maxSpeed, Math.min(p.maxSpeed, p.vx + p.ax));
    // chase: turn a little towards the target's middle each frame, at `speed`.
    // (Only square roots: every browser computes them exactly the same, for online play.)
    if (p.chase) {
      const dx = p.chase.x - p.x;
      const dy = p.chase.y - p.chase.h / 2 - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      p.vx += ((dx / d) * p.speed - p.vx) * p.steer;
      p.vy += ((dy / d) * p.speed - p.vy) * p.steer;
    }
    p.vy += p.gravity;
    p.x += p.vx;
    p.y += p.vy;
    if (p.rests && p.y + p.h / 2 >= GROUND_Y) Object.assign(p, { y: GROUND_Y - p.h / 2, vx: 0, vy: 0, gravity: 0 });
    const offStage = p.x < -100 || p.x > WIDTH + 100 || p.y + p.h / 2 > GROUND_Y + 1;
    if (--p.life <= 0 || offStage) p.dead = true;
  };

  function rotated(ctx, p, drawShape) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    drawShape();
    ctx.restore();
  }

  const DRAW = {
    egg: (ctx, p) => rotated(ctx, p, () => D.ellipse(ctx, 0, 0, p.h / 2, p.w / 2, '#fffaf0')),
    venom: (ctx, p) => rotated(ctx, p, () => {
      D.ellipse(ctx, 0, 0, p.w / 2, p.h / 2, '#9be15d');
      D.circle(ctx, -6, -2, 4, '#d9ffb0');
    }),
    quill: (ctx, p) => rotated(ctx, p, () => D.poly(ctx, [[-11, -3], [11, 0], [-11, 3]], '#eadbbd')),
    fire: (ctx, p) => rotated(ctx, p, () => {
      D.ellipse(ctx, -6, 0, p.w / 2 + 4, p.h / 2, '#ff6b2c');
      D.ellipse(ctx, 2, 0, p.w / 3, p.h / 3, '#ffd23c');
    }),
    peel: (ctx, p) => {
      D.poly(ctx, [[p.x - 14, p.y + 8], [p.x - 4, p.y - 8], [p.x, p.y + 2], [p.x + 4, p.y - 8], [p.x + 14, p.y + 8]], '#ffe04a');
    },
    arrow: (ctx, p) => rotated(ctx, p, () => {
      D.line(ctx, -18, 0, 14, 0, '#8b5a2b', 3);
      D.poly(ctx, [[14, -5], [24, 0], [14, 5]], '#d9d9e0');
      D.poly(ctx, [[-20, -6], [-12, 0], [-20, 6], [-16, 0]], '#ff6b5a');
    }),
    squawk: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      for (const r of [8, 16]) {
        D.stroke(ctx, '#ffe9a8', 4, (c) => c.arc(p.x - s * 8, p.y, r, s > 0 ? -0.8 : Math.PI - 0.8, s > 0 ? 0.8 : Math.PI + 0.8));
      }
    },
    gust: (ctx, p) => {
      for (const i of [-1, 0, 1]) {
        D.stroke(ctx, 'rgba(230, 245, 255, 0.85)', 4, (c) => c.arc(p.x, p.y + (i * p.h) / 3, p.w / 3, 0, Math.PI * 1.5));
      }
    },
    water: (ctx, p) => {
      D.circle(ctx, p.x, p.y, p.w / 2, '#5ab8ff');
      D.circle(ctx, p.x - 3, p.y - 3, p.w / 6, '#d6f0ff');
    },
    pearl: (ctx, p) => {
      for (let i = 3; i >= 1; i--) { // a flaming trail behind it
        D.circle(ctx, p.x - p.vx * i * 3, p.y - p.vy * i * 3, (p.w / 2) * (1 - i * 0.2), i % 2 ? '#ff6b2c' : '#ffd23c');
      }
      D.circle(ctx, p.x, p.y, p.w / 2, '#fff1b8');
      D.circle(ctx, p.x - p.w / 6, p.y - p.w / 6, p.w / 8, '#ffffff');
    },
    bubble: (ctx, p) => {
      D.circle(ctx, p.x, p.y, p.w / 2, 'rgba(160, 220, 255, 0.45)');
      D.circle(ctx, p.x - p.w / 6, p.y - p.w / 6, p.w / 8, '#ffffff');
    },
    wave: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      const [back, front, top] = [p.x - (s * p.w) / 2, p.x + (s * p.w) / 2, p.y - p.h / 2];
      D.poly(ctx, [[back, GROUND_Y], [back + s * p.w * 0.2, top + p.h * 0.4], [p.x + s * p.w * 0.15, top],
        [front, top + p.h * 0.3], [p.x + s * p.w * 0.2, top + p.h * 0.35], [front, GROUND_Y]], '#5ab8ff');
      D.circle(ctx, p.x + s * p.w * 0.1, top + p.h * 0.25, p.h * 0.1, '#d6f0ff');
    },
    // A running sheep (the Ram's stampede): woolly puffs, a dark head and legs.
    sheep: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      const step = Math.sin(p.x / 9) * 5;
      for (const dx of [-14, 10]) D.line(ctx, p.x + s * dx, p.y + 8, p.x + s * (dx + step), p.y + 24, '#3a2a2a', 4);
      for (const [dx, dy] of [[-16, 0], [0, -8], [14, 0], [0, 6], [-6, -4]]) D.circle(ctx, p.x + s * dx, p.y + dy, 13, '#f4efe6');
      D.ellipse(ctx, p.x + s * 26, p.y - 6, 9, 11, '#3a2a2a');
      D.circle(ctx, p.x + s * 29, p.y - 9, 2, '#ffffff');
    },
    // A running spirit wolf (the Wolf's howl): pale blue and see-through.
    spiritWolf: (ctx, p) => {
      const s = Math.sign(p.vx) || 1;
      const step = Math.sin(p.x / 10) * 6;
      const glow = '#d8e9ff';
      ctx.save();
      ctx.globalAlpha = 0.8;
      for (const dx of [-16, 12]) D.line(ctx, p.x + s * dx, p.y + 6, p.x + s * (dx + step), p.y + 24, '#bcd8ff', 5);
      D.ellipse(ctx, p.x - s * 30, p.y - 6, 15, 6, glow, -s * 0.4); // tail
      D.ellipse(ctx, p.x, p.y, 26, 13, glow);                        // body
      D.poly(ctx, [[p.x + s * 20, p.y - 18], [p.x + s * 25, p.y - 34], [p.x + s * 31, p.y - 19]], glow); // ear
      D.circle(ctx, p.x + s * 26, p.y - 10, 11, glow);               // head
      D.ellipse(ctx, p.x + s * 38, p.y - 6, 9, 5, glow);             // snout
      D.circle(ctx, p.x + s * 29, p.y - 12, 2, '#3a6fd8');           // eye
      ctx.restore();
    },
    shock: (ctx, p) => {
      const top = p.y - p.h / 2;
      D.poly(ctx, [[p.x - p.w / 2, GROUND_Y], [p.x - p.w / 4, top + 8], [p.x, top],
        [p.x + p.w / 4, top + 12], [p.x + p.w / 2, GROUND_Y]], '#a5673a');
    },
  };

  AR.drawProjectile = (ctx, p) => DRAW[p.kind](ctx, p);
  AR.PROJECTILE_KINDS = Object.freeze(Object.keys(DRAW));
})(window.AR = window.AR || {});
