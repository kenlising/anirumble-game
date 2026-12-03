// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Makes the game fill the screen: sizes the canvas to the screen's shape
// (js/core/view.js), and on phones asks the browser for full screen (no
// address bar) turned sideways, where the browser allows it.
(function (AR) {
  'use strict';

  // Size the canvas for a screen of width x height CSS pixels. The canvas
  // holds the whole view in game units and CSS scales it to the screen.
  AR.fitCanvas = function (canvas, width, height) {
    const v = AR.fitView(width, height);
    if (canvas.width !== v.w) canvas.width = v.w;
    if (canvas.height !== v.h) canvas.height = v.h;
    const scale = Math.min(width / v.w, height / v.h); // fills it, unless the shape is beyond the limits
    canvas.style.width = `${Math.round(v.w * scale)}px`;
    canvas.style.height = `${Math.round(v.h * scale)}px`;
    return v;
  };

  // Full screen, sideways. Browsers only allow this straight after a tap, and
  // some (iPhone) not at all: then nothing happens and the game still works.
  AR.enterFullscreen = function (doc = document, screen = window.screen) {
    const page = doc.documentElement;
    if (doc.fullscreenElement || typeof page?.requestFullscreen !== 'function') return;
    Promise.resolve(page.requestFullscreen({ navigationUI: 'hide' }))
      .then(() => screen?.orientation?.lock?.('landscape'))
      .catch(() => { /* not allowed here: keep playing in the page */ });
  };
})(window.AR = window.AR || {});
