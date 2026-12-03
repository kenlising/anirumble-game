// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Projectiles: eggs, venom, quills, ground shockwaves, fireballs and banana peels.
// (x, y) is the centre. They vanish when they hit, land, leave the arena or expire,
// except ones that rest (a banana peel): those lie on the floor until they expire.
(function (AR) {
  'use strict';

  const { WIDTH, GROUND_Y } = AR.config;
  const D = AR.draw;

  AR.createProjectile = (p) => ({ vy: 0, gravity: 0, w: 20, h: 20, life: 120, dead: false, ...p });

  AR.projectileBox = (p) => ({ x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h });

  AR.updateProjectile = function (p) {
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
    shock: (ctx, p) => {
      const top = p.y - p.h / 2;
      D.poly(ctx, [[p.x - p.w / 2, GROUND_Y], [p.x - p.w / 4, top + 8], [p.x, top],
        [p.x + p.w / 4, top + 12], [p.x + p.w / 2, GROUND_Y]], '#a5673a');
    },
  };

  AR.drawProjectile = (ctx, p) => DRAW[p.kind](ctx, p);
  AR.PROJECTILE_KINDS = Object.freeze(Object.keys(DRAW));
})(window.AR = window.AR || {});
