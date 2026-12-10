// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A 3D preview of one fighter for the menus (the select cards in 3D RUMBLE):
// its 3D model, turned three-quarters towards us and slowly swinging to show its sides, blinking and breathing, and now and
// then showing off a punch or kick (all six: AR.PREVIEW_DEMO).
// Three.js loads on first use, as for a 3D fight. Until it has, or if this
// device can't draw 3D, draw() returns false and the menu draws the 2D picture.
(function (AR) {
  'use strict';

  const { WIDTH: W, GROUND_Y } = AR.config;
  const KEEP = 8;                 // models kept ready (the cursor comes back to them)
  const SWING = 0.012;             // swing speed: there and back in about 9 seconds
  const ANGLE = Object.freeze({ toward: 0.7, swing: 0.5 }); // turned three-quarters to us, swinging either way
  const SHOW_EVERY = 150;         // frames between moves shown off
  const CAM = Object.freeze({ fov: 30, y: 1.05, d: 5.2, aim: 0.95 }); // world units (100 game pixels)
  const LIGHT = Object.freeze({ sky: 0xfff4e6, ground: 0x6b4a3a, skyPower: 2.4, sun: 0xffffff, sunPower: 1.8 });
  // The moves shown off, one after another: every punch and kick, low and high.
  const DEMO = Object.freeze(['light', 'uppercut', 'heavy', 'sweep', 'highKick', 'lowPunch']);
  AR.PREVIEW_DEMO = DEMO;
  AR.PREVIEW_3D = Object.freeze({ KEEP, SWING, SHOW_EVERY });

  // What the model is doing at this age: idling, or partway through a demo move.
  AR.previewPose = function (age) {
    const turn = Math.floor(age / SHOW_EVERY);
    const move = AR.MOVES[DEMO[turn % DEMO.length]];
    const frame = age - turn * SHOW_EVERY - (SHOW_EVERY - AR.moveLength(move)); // the move ends each turn
    return frame >= 0 ? { move, frame } : null;
  };

  AR.create3dPreview = function ({ doc = document, load = AR.loadThree } = {}) {
    let state = 'loading';
    let built = null;
    let disposed = false;

    function build(T) {
      const renderer = AR.renderer3d(T, doc);
      const geo = AR.createGeometries3d(T);
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyPower));
      const sun = new T.DirectionalLight(LIGHT.sun, LIGHT.sunPower);
      sun.position.set(-3, 8, 6);
      scene.add(sun);
      const stand = new T.Group(); // turns; the shown model goes on it
      scene.add(stand);
      const camera = new T.PerspectiveCamera(CAM.fov, 1, 0.1, 50);
      camera.position.set(0, CAM.y, CAM.d);
      camera.lookAt(0, CAM.aim, 0);
      return { T, renderer, geo, scene, stand, camera, models: new Map() };
    }

    load(doc).then((T) => {
      if (disposed) return;
      try {
        built = build(T);
        state = 'ready';
      } catch {
        state = 'failed';
      }
    }, () => { state = 'failed'; });

    // The model for this fighter, built once and kept for a while.
    function modelFor(f) {
      const { models } = built;
      if (models.has(f)) {
        const m = models.get(f);
        models.delete(f); // most recently used last
        models.set(f, m);
        return m;
      }
      const rig = AR.createRig3d(built.T, f, built.geo);
      models.set(f, rig);
      if (models.size > KEEP) {
        const [oldest, old] = models.entries().next().value;
        old.dispose();
        models.delete(oldest);
      }
      return rig;
    }

    return {
      get state() { return state; },
      get models() { return built ? built.models.size : 0; },

      // Draws fighter f (a menu fighter, not one in a fight) into box { x, y, w, h }
      // of the game screen. Returns false if it can't (yet): draw it in 2D then.
      draw(ctx, f, box, { facing = 1 } = {}) {
        if (state !== 'ready') return false;
        const { renderer, scene, stand, camera } = built;
        const rig = modelFor(f);
        // Posed as a fighter standing in the middle of the floor, with a move now and then.
        const was = { x: f.x, y: f.y, state: f.state, attack: f.attack, facing: f.facing };
        const demo = AR.previewPose(f.age);
        Object.assign(f, { x: W / 2, y: GROUND_Y, facing, grounded: true, state: demo ? 'attack' : 'idle',
          attack: demo ? { ...demo, hitbox: { box: demo.move.box } } : null });
        rig.update(f, []);
        Object.assign(f, was);

        stand.clear();
        stand.add(rig.root, rig.shadow);
        // Facing its side of the screen, but turned towards us, so the face always shows.
        stand.rotation.y = -facing * ANGLE.toward + Math.sin(f.age * SWING) * ANGLE.swing;
        if (camera.aspect !== box.w / box.h) {
          camera.aspect = box.w / box.h;
          camera.updateProjectionMatrix();
        }
        AR.fitRenderer3d(renderer, Math.round(box.w), Math.round(box.h));
        renderer.render(scene, camera);
        ctx.drawImage(renderer.domElement, box.x, box.y, box.w, box.h);
        return true;
      },

      dispose() {
        disposed = true;
        if (!built) return;
        for (const rig of built.models.values()) rig.dispose();
        built.geo.dispose();
        built = null;
        state = 'loading';
      },
    };
  };
})(window.AR = window.AR || {});
