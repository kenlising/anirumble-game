// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Colour skins: other colours for every animal, made by shifting its own
// palette (so each animal keeps its pattern, just recoloured). Classic is
// always available; the others are earned (js/progress/skin-unlocks.js).
// A skin recolours the whole fighter, including the parts a fusion borrows.
(function (AR) {
  'use strict';

  const { mixHue } = AR.color;

  const skin = (s) => Object.freeze(s);

  AR.SKINS = Object.freeze([
    skin({ id: 'classic', name: 'Classic' }),
    skin({ id: 'shadow', name: 'Shadow', shift: ({ h, s, l }) => ({ h: mixHue(h, 275, 0.55), s: s * 0.65, l: l * 0.5 + 0.06 }) }),
    skin({ id: 'frost', name: 'Frost', shift: ({ h, s, l }) => ({ h: mixHue(h, 200, 0.75), s: s * 0.6 + 0.1, l: 0.4 + l * 0.55 }) }),
    skin({ id: 'golden', name: 'Golden', shift: ({ h, s, l }) => ({ h: mixHue(h, 45, 0.85), s: Math.max(s, 0.8), l: 0.2 + l * 0.55 }) }),
  ]);
  AR.SKIN_IDS = Object.freeze(AR.SKINS.map((s) => s.id));

  // Unknown ids are Classic.
  AR.skinById = (id) => AR.SKINS.find((s) => s.id === id) || AR.SKINS[0];

  // An animal's colours in a skin (the same object for Classic).
  AR.skinColors = function (colors, id) {
    const s = AR.skinById(id);
    if (!s.shift) return colors;
    return Object.freeze(Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, AR.color.isHex(v) ? AR.color.adjust(v, s.shift) : v])));
  };
})(window.AR = window.AR || {});
