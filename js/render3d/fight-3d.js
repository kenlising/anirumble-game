// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D picture of a fight. The fight itself is the same 2D game (the same
// rules, the same match); this only draws it differently, every frame:
//   1. copy each fighter's place and pose onto its 3D model (rig-3d.js)
//   2. ease the camera towards the fighters (camera-3d.js) and render
//   3. copy the 3D picture onto the game's canvas
//   4. draw the 2D extras on top, where the fight's line shows on screen:
//      projectiles, sparks, pop-up words, player tags and guard bars
// The HUD and menus are then drawn over it as usual (js/scenes/fight.js).
// Three.js loads on first use (three-loader.js); until it has, or if this
// device can't draw 3D (no WebGL), draw() returns false and the fight is
// drawn in 2D instead, with a note saying why.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const CAM = AR.camera3d;
  const MESSAGES = Object.freeze({
    loading: 'Loading 3D...',
    failed: '3D isn\'t available on this device: showing the fight in 2D',
  });

  // One WebGL drawing surface for the whole visit (browsers allow only a few).
  let shared = null;
  function rendererFor(T, doc) {
    if (shared && shared.T === T) return shared.renderer;
    const renderer = new T.WebGLRenderer({ canvas: doc.createElement('canvas'), antialias: true, powerPreference: 'high-performance' });
    shared = { T, renderer };
    return renderer;
  }

  // match: the fight to show; stageId: its stage; load: gets THREE (tests pass a fake).
  AR.create3dFight = function ({ match, stageId, doc = document, load = AR.loadThree }) {
    let state = 'loading';
    let built = null;
    let cam = CAM.target(match.fighters);
    let disposed = false;

    function build(T) {
      const renderer = rendererFor(T, doc);
      const geo = AR.createGeometries3d(T);
      const stage = AR.createStage3d(T, stageId, doc, geo);
      const camera = new T.PerspectiveCamera(CAM.FOV, W / H, 0.1, 200);
      const rigs = match.fighters.map((f) => AR.createRig3d(T, f, geo));
      for (const rig of rigs) stage.scene.add(rig.root, rig.shadow);
      return { T, renderer, geo, stage, camera, rigs, size: '' };
    }

    load(doc).then((T) => {
      if (disposed) return;
      try {
        built = build(T);
        state = 'ready';
      } catch {
        state = 'failed'; // no WebGL here
      }
    }, () => { state = 'failed'; });

    // The 2D extras, drawn where the fight's line shows in the 3D picture.
    function drawExtras(ctx, place, showBoxes) {
      const battle = match.battle;
      ctx.save();
      ctx.transform(place.k, 0, 0, place.k, place.ex, place.ey);
      for (const p of battle.projectiles) AR.drawProjectile(ctx, p);
      match.fighters.forEach((f, i) => AR.drawFighterExtras(ctx, f, showBoxes, battle.tags[i]));
      battle.effects.draw(ctx);
      ctx.restore();
    }

    return {
      get state() { return state; },
      // A line to show under the timer while 3D isn't showing, or null.
      get note() { return MESSAGES[state] || null; },

      // Draws the fight in 3D. Returns false if it can't (yet): draw it in 2D then.
      draw(ctx, showBoxes = false) {
        if (state !== 'ready') return false;
        const { renderer, camera, stage, rigs } = built;
        const v = AR.view;
        const size = `${v.w}x${v.h}`;
        if (built.size !== size) {
          renderer.setSize(v.w, v.h, false);
          camera.aspect = v.w / v.h;
          camera.updateProjectionMatrix();
          built.size = size;
        }
        rigs.forEach((rig, i) => rig.update(match.fighters[i], match.battle.platforms));
        cam = CAM.ease(cam, CAM.target(match.fighters));
        camera.position.set(cam.x, cam.y, cam.d);
        camera.lookAt(cam.x, cam.y, 0); // straight on: the fight's line stays flat on screen
        renderer.render(stage.scene, camera);
        ctx.drawImage(renderer.domElement, -v.x, -v.y, v.w, v.h);
        drawExtras(ctx, CAM.affine(cam, v.h), showBoxes);
        if (match.battle.flash > 0) AR.draw.cover(ctx, `rgba(255, 255, 255, ${(0.5 * match.battle.flash) / AR.KO_FLASH})`);
        return true;
      },

      // Frees this fight's 3D things (the drawing surface is kept for the next one).
      dispose() {
        disposed = true;
        if (!built) return;
        for (const rig of built.rigs) rig.dispose();
        built.stage.dispose();
        built.geo.dispose();
        built = null;
        state = 'loading';
      },
    };
  };
})(window.AR = window.AR || {});
