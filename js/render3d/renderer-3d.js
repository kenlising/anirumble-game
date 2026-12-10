// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The one WebGL drawing surface for the whole visit (browsers allow only a
// few), shared by the 3D fight (fight-3d.js) and the 3D previews on the menus
// (preview-3d.js). It is see-through where nothing is drawn, so a preview
// sits on the menu behind it; a fight's sky covers it all anyway.
(function (AR) {
  'use strict';

  let shared = null;

  AR.renderer3d = function (T, doc) {
    if (shared && shared.T === T) return shared.renderer;
    const renderer = new T.WebGLRenderer({ canvas: doc.createElement('canvas'), antialias: true, alpha: true,
      powerPreference: 'high-performance' });
    shared = { T, renderer, size: '' };
    return renderer;
  };

  // Sizes the surface to w x h pixels, only when that changes (resizing clears it).
  AR.fitRenderer3d = function (renderer, w, h) {
    const size = `${w}x${h}`;
    if (shared?.renderer === renderer && shared.size === size) return false;
    renderer.setSize(w, h, false);
    if (shared?.renderer === renderer) shared.size = size;
    return true;
  };
})(window.AR = window.AR || {});
