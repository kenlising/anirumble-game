// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The visible area. The game itself is always 1280x720, but screens come in
// other shapes (most phones are wider, tablets are taller). Instead of black
// bars, the view grows to the screen's shape and the extra room shows more
// background. In game coordinates the view runs from (-x, -y) to (W + x, H + y).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const WIDEST = 2.4;   // wider screens than this get thin bars (beyond any phone)
  const TALLEST = 4 / 3; // taller screens than this (phones held upright) too

  AR.VIEW_LIMITS = Object.freeze({ WIDEST, TALLEST });

  // The current view, shared by drawing and touch. Starts as exactly the game.
  AR.view = { x: 0, y: 0, w: W, h: H };

  // Fit the view to a screen of width x height (any units). Changes AR.view in
  // place and returns it.
  AR.fitView = function (width, height, view = AR.view) {
    const shape = Math.min(WIDEST, Math.max(TALLEST, width / height || W / H));
    const even = (n) => Math.round(n / 2) * 2; // whole pixels on both sides
    const w = shape >= W / H ? even(H * shape) : W;
    const h = shape >= W / H ? H : even(W / shape);
    return Object.assign(view, { x: (w - W) / 2, y: (h - H) / 2, w, h });
  };
})(window.AR = window.AR || {});
