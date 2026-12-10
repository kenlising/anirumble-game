// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The arena: draws the current stage (js/world/stages/). A stage is painted
// once onto a hidden canvas, then copied each frame (much faster than redrawing
// every hill and fence post 60 times a second), and painted again only when the
// stage or the view's size changes. It fills the whole view (js/core/view.js):
// on wide or tall screens the stage carries on past the 1280x720 game. A
// stage's few moving things (snow, bubbles, lanterns) are drawn on top each frame.
// The floating platforms are painted with it, in the stage's colours.
(function (AR) {
  'use strict';

  AR.createArena = function (doc = document) {
    const layer = doc.createElement('canvas');
    let stage = AR.STAGES[0];
    let painted = null; // the stage and view size the layer was painted for
    let frame = 0;      // for the moving things

    function paint(v, key) {
      layer.width = v.w;
      layer.height = v.h;
      const ctx = layer.getContext('2d');
      ctx.translate(v.x, v.y);
      stage.paint(ctx, v);
      AR.scenery.platforms(ctx, stage.platform);
      painted = key;
    }

    return {
      get stage() { return stage.id; },
      // Show this stage from now on (unknown ids show the farm).
      use(id) { stage = AR.stageById(id); },
      draw(target) {
        const v = AR.view;
        const key = `${stage.id} ${v.w}x${v.h}`;
        if (painted !== key) paint(v, key);
        target.drawImage(layer, -v.x, -v.y);
        frame++;
        stage.ambient?.(target, frame, v);
      },
    };
  };
})(window.AR = window.AR || {});
