// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Colour maths for recolouring (the animals' colour skins): "#rrggbb" to hue,
// saturation and lightness and back. Hue is in degrees (0-360), the others 0-1.
(function (AR) {
  'use strict';

  const clamp01 = (n) => Math.min(1, Math.max(0, n));

  function toHsl(hex) {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s, l };
  }

  function toHex({ h, s, l }) {
    [s, l] = [clamp01(s), clamp01(l)];
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
  }

  // Turns hue `from` a share t of the way towards `to`, the short way round.
  function mixHue(from, to, t) {
    const diff = ((to - from + 540) % 360) - 180;
    return (from + diff * t + 360) % 360;
  }

  AR.color = Object.freeze({
    toHsl,
    toHex,
    mixHue,
    // A new "#rrggbb" from change({ h, s, l }) -> { h, s, l }.
    adjust: (hex, change) => toHex(change(toHsl(hex))),
    isHex: (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v),
  });
})(window.AR = window.AR || {});
