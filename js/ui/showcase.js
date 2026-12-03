// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws animals as menu pictures (not as fighters in a battle): at any spot,
// any size, idling in place. Keeps one display fighter per fusion so they
// are not rebuilt every frame.
(function (AR) {
  'use strict';

  AR.createShowcase = function () {
    const cache = new Map();

    function fighterFor({ base, extra = null, skin = 'classic' }) {
      const key = `${base}+${extra}+${skin}`;
      if (!cache.has(key)) cache.set(key, AR.buildFighter({ base, extra, skin }));
      return cache.get(key);
    }

    return {
      fighterFor,
      tick() { for (const f of cache.values()) f.age++; },
      // Feet at (x, y); facing 1 = right, -1 = left.
      draw(ctx, pick, x, y, { scale = 1, facing = 1 } = {}) {
        const f = fighterFor(pick);
        Object.assign(f, { x: 0, y: 0, facing, state: 'idle', grounded: true });
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        AR.draw.shadow(ctx, 0, 0, f.w, 0);
        AR.drawAnimal(ctx, f);
        ctx.restore();
        return f;
      },
    };
  };
})(window.AR = window.AR || {});
