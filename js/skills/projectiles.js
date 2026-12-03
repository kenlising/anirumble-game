// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Projectiles: eggs, venom, quills and ground shockwaves.
// (x, y) is the centre. They vanish when they hit, land, leave the arena or expire.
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
    shock: (ctx, p) => {
      const top = p.y - p.h / 2;
      D.poly(ctx, [[p.x - p.w / 2, GROUND_Y], [p.x - p.w / 4, top + 8], [p.x, top],
        [p.x + p.w / 4, top + 12], [p.x + p.w / 2, GROUND_Y]], '#a5673a');
    },
  };

  AR.drawProjectile = (ctx, p) => DRAW[p.kind](ctx, p);
  AR.PROJECTILE_KINDS = Object.freeze(Object.keys(DRAW));
})(window.AR = window.AR || {});
