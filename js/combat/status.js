// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Effects that change health outside a normal hit: poison, healing, thorns.
// Poison and thorns never finish a fighter off (they stop at 1 health).
(function (AR) {
  'use strict';

  AR.status = Object.freeze({
    // Deal `total` damage spread over `frames`. A stronger poison replaces a weaker one.
    poison(f, total, frames) {
      const per = total / frames;
      if (!f.poison || per >= f.poison.per) f.poison = { per, left: frames };
      else f.poison.left = Math.max(f.poison.left, frames);
    },

    heal(f, amount) {
      if (f.state !== 'ko') f.hp = Math.min(f.maxHp, f.hp + amount);
    },

    hurt(f, amount) {
      if (f.state === 'ko') return;
      f.hp = Math.max(1, f.hp - amount);
      f.flash = 4;
    },

    tick(f) {
      const p = f.poison;
      if (!p) return;
      if (f.state !== 'ko') f.hp = Math.max(1, f.hp - p.per);
      if (--p.left <= 0) f.poison = null;
    },
  });
})(window.AR = window.AR || {});
