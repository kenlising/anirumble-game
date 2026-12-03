// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Turns an animal (or a fusion of two) into a ready-to-fight fighter.
// boss: Arcade mode's final rival, tougher and stronger than usual.
// skin: a colour skin (js/animals/skins.js); only changes the look.
(function (AR) {
  'use strict';

  AR.BOSS_BOOST = Object.freeze({ hp: 1.5, power: 1.15 });

  AR.buildFighter = function ({ base, extra = null, name, boss = false, skin = 'classic' }) {
    const spec = AR.fuse(base, extra, skin);
    const stats = boss
      ? { ...spec.stats, hp: Math.round(spec.stats.hp * AR.BOSS_BOOST.hp), power: spec.stats.power * AR.BOSS_BOOST.power }
      : spec.stats;
    const f = AR.createFighter({ name: name || spec.name, x: 0, stats, look: spec.look, kit: spec.kit });
    f.species = spec;
    return f;
  };
})(window.AR = window.AR || {});
