// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A stage in 3D (its data: js/render3d/stages-3d.js): a gradient sky, fog that
// fades the distance into it, a soft sky light plus a sun, the floor, the
// floating platforms (AR.config.PLATFORMS, in the stage's own platform style:
// js/render3d/platforms-3d.js) and
// the scenery, built from simple flat-shaded shapes.
(function (AR) {
  'use strict';

  const { U, toWorld } = AR.camera3d;
  const { WIDTH: W } = AR.config;
  const FLOOR = Object.freeze({ width: 9000, depth: 6000, front: 600 }); // game pixels
  const FOG = Object.freeze({ near: 18, far: 46 });   // world units
  const LIGHT = Object.freeze({ sky: 2.4, sun: 1.8 });

  // The sky as a tall gradient picture, used as the scene's background.
  function skyTexture(T, doc, stops) {
    const c = doc.createElement('canvas');
    c.width = 4;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    for (const [at, color] of stops) g.addColorStop(at, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  AR.createStage3d = function (T, stageId, doc, geo) {
    const data = AR.STAGES_3D[AR.stageById(stageId).id];
    const look = AR.stageById(stageId).platform;
    const mats = AR.createMaterials3d(T);
    const scene = new T.Scene();
    const sky = skyTexture(T, doc, data.sky);
    scene.background = sky;
    scene.fog = new T.Fog(data.fog, FOG.near, FOG.far);
    scene.add(new T.HemisphereLight(data.light.sky, data.light.ground, LIGHT.sky));
    const sun = new T.DirectionalLight(data.light.sun, LIGHT.sun);
    sun.position.set(-3, 8, 6);
    scene.add(sun);

    // Everything here is in game pixels (x across, y up, z depth), scaled to world units.
    const world = new T.Group();
    world.scale.set(U, U, U);
    world.position.set(-W / 2 * U, 0, 0);
    scene.add(world);
    const add = (shape, flat = true) => {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color, { flat, glow: s.glow }), geo, flat);
      world.add(mesh);
      return mesh;
    };
    // Platforms are drawn after the scenery and never hide a fighter (as in 2D,
    // where they are part of the background): fighters stand on them and pass in
    // front. Their pieces don't hide each other either, so they are drawn in
    // order, back to front.
    let drawn = 0;
    const addPlatform = (shape) => {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color, { under: true }), geo);
      const order = AR.RENDER_ORDER.platform + (drawn++) * 1e-4;
      mesh.traverse((m) => { m.renderOrder = order; });
      world.add(mesh);
    };
    const { box } = AR.shapes3d;

    // The floor: its top level with the 2D floor, reaching far back and a little forward.
    add(box([W / 2, -30, (FLOOR.front - FLOOR.depth) / 2], [FLOOR.width, 60, FLOOR.depth], data.floor.top));
    add(box([W / 2, -64, FLOOR.front], [FLOOR.width, 8, 8], data.floor.side));
    // The platforms, in the stage's own style.
    for (const p of AR.config.PLATFORMS) for (const shape of AR.platform3d(p, look)) addPlatform(shape);
    for (const shape of data.props()) add(shape);

    return {
      scene,
      toWorld,
      dispose() { mats.dispose(); sky.dispose(); },
    };
  };
})(window.AR = window.AR || {});
