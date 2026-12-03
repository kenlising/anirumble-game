// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Turns an animal (or a fusion of two) into a ready-to-fight fighter.
(function (AR) {
  'use strict';

  AR.buildFighter = function ({ base, extra = null, name }) {
    const spec = AR.fuse(base, extra);
    const f = AR.createFighter({ name: name || spec.name, x: 0, stats: spec.stats, look: spec.look, kit: spec.kit });
    f.species = spec;
    return f;
  };
})(window.AR = window.AR || {});
