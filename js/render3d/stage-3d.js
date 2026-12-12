// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A stage in 3D (its data: js/render3d/stages-3d.js): a gradient sky, fog that
// fades the distance into it, a soft sky light plus a sun, the floor, the
// floating platforms (AR.config.PLATFORMS, in the stage's own platform style:
// js/render3d/platforms-3d.js) and
// the scenery, built from simple flat-shaded shapes.
// roam (first person, js/render3d/roam-3d.js): the land can be walked round,
// so the scenery stands all the way round it (the stage's own, copied to the
// four sides and moved out, clear of the arena), and stage.roam(place) turns
// the land (floor, platforms, scenery and sun) under the fight's line, and
// floats the platforms to where they drifted on it.
(function (AR) {
  'use strict';

  const { U, toWorld } = AR.camera3d;
  const { WIDTH: W } = AR.config;
  const FLOOR = Object.freeze({ width: 9000, depth: 6000, front: 600 }); // game pixels
  const FOG = Object.freeze({ near: 18, far: 46 });   // world units
  const LIGHT = Object.freeze({ sky: 2.4, sun: 1.8 });
  const SEE_THROUGH = 0.28; // a platform's opacity while it's over a first-person player's head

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

  // A big glowing ball high up (a sun or moon): only one of those, behind.
  const isSkyLight = (s) => s.glow && s.shape === 'ball' && (Array.isArray(s.r) ? s.r[0] : s.r) >= 60;
  const SIDES = 4;

  AR.createStage3d = function (T, stageId, doc, geo, { roam = false } = {}) {
    const data = AR.STAGES_3D[AR.stageById(stageId).id];
    const look = AR.stageById(stageId).platform;
    const mats = AR.createMaterials3d(T);
    const scene = new T.Scene();
    const sky = skyTexture(T, doc, data.sky);
    scene.background = sky;
    scene.fog = new T.Fog(data.fog, FOG.near, FOG.far);
    scene.add(new T.HemisphereLight(data.light.sky, data.light.ground, LIGHT.sky));
    const sun = new T.DirectionalLight(data.light.sun, LIGHT.sun);
    const SUN = [-3, 8, 6];
    sun.position.set(...SUN);
    scene.add(sun);

    // Everything here is in game pixels (x across, y up, z depth), scaled to world units.
    const world = new T.Group();
    world.scale.set(U, U, U);
    world.position.set(-W / 2 * U, 0, 0);
    scene.add(world);
    // The land: the floor and scenery (in first person it turns under the fight's line).
    const land = new T.Group();
    world.add(land);
    const deck = new T.Group(); // the platforms, floating over the land
    land.add(deck);
    const add = (shape, flat = true, into = land) => {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color, { flat, glow: s.glow }), geo, flat);
      into.add(mesh);
      return mesh;
    };
    // Platforms are drawn after the scenery and never hide a fighter (as in 2D,
    // where they are part of the background): fighters stand on them and pass in
    // front. Their pieces don't hide each other either, so they are drawn in
    // order, back to front.
    let drawn = 0;
    const platformMeshes = AR.config.PLATFORMS.map(() => []); // each platform's meshes, to see through it
    // Walking round, the ring is both rules' side platforms (0 and 2): they share its meshes.
    const meshesOf = roam ? [0, 1, 0] : [0, 1, 2];
    const addPlatform = (shape, i) => {
      const mesh = AR.mesh3d(T, shape, (s) => mats.get(s.color, { under: true }), geo);
      const order = AR.RENDER_ORDER.platform + (drawn++) * 1e-4;
      mesh.traverse((m) => { m.renderOrder = order; if (m.isMesh) platformMeshes[i].push(m); });
      deck.add(mesh); // over the land: walking round, they drift after the fight
    };
    const wanted = AR.config.PLATFORMS.map(() => false); // which platforms are wanted see-through
    // See-through copies of the platforms' materials (first person, under one).
    const faded = new Map();
    const fadedOf = (m) => {
      if (!faded.has(m)) faded.set(m, Object.assign(m.clone(), { transparent: true, opacity: SEE_THROUGH, depthWrite: false }));
      return faded.get(m);
    };
    const { box } = AR.shapes3d;

    // The floor: its top level with the 2D floor, reaching far back and a little
    // forward (all the way round, when roaming).
    if (roam) add(box([W / 2, -30, 0], [FLOOR.width, 60, FLOOR.width], data.floor.top));
    else {
      add(box([W / 2, -30, (FLOOR.front - FLOOR.depth) / 2], [FLOOR.width, 60, FLOOR.depth], data.floor.top));
      add(box([W / 2, -64, FLOOR.front], [FLOOR.width, 8, 8], data.floor.side));
    }
    // The platforms, in the stage's own style: round ones walking round, else as in 2D.
    if (roam) for (const { index, shapes } of AR.roundPlatform3d(look)) for (const shape of shapes) addPlatform(shape, index);
    else AR.config.PLATFORMS.forEach((p, i) => { for (const shape of AR.platform3d(p, look)) addPlatform(shape, i); });
    if (!roam) for (const shape of data.props()) add(shape);
    else {
      // The scenery on all four sides: turned round the arena's middle and moved
      // back, so the land near the arena stays clear for walking round.
      const props = data.props();
      const depth = (s) => -(s.at ? s.at[2] : s.path ? Math.max(...s.path.map((p) => p[2])) : s.z);
      const nearest = Math.min(...props.map(depth).filter((d) => d > 0));
      for (let side = 0; side < SIDES; side++) {
        const turned = new T.Group();
        turned.position.set(W / 2, side * 0.5, 0); // a hair apart, so overlapping ground pieces don't flicker
        turned.rotation.y = (side * Math.PI * 2) / SIDES;
        const moved = new T.Group();
        moved.position.set(-W / 2, 0, -Math.max(0, AR.ROAM.clear - nearest));
        turned.add(moved);
        land.add(turned);
        for (const shape of props) if (side === 0 || !isSkyLight(shape)) add(shape, true, moved);
      }
    }

    return {
      scene,
      toWorld,
      // First person: platform i see-through (on) or solid, so one overhead doesn't block the view.
      seeThrough(i, on) {
        wanted[i] = on;
        const g = meshesOf[i];
        on = wanted.some((w, j) => w && meshesOf[j] === g); // shared meshes: see-through if any wants it
        for (const m of platformMeshes[g]) {
          m.userData.solid ||= m.material;
          m.material = on ? fadedOf(m.userData.solid) : m.userData.solid;
        }
      },
      // First person: turn and shift the land (a place from roam-3d.js), and the sun with it.
      roam(place) {
        land.rotation.y = place.spin;
        land.position.set(place.x, 0, place.z);
        if (place.deck) {
          deck.rotation.y = place.deck.spin;
          deck.position.set(place.deck.x, 0, place.deck.z);
        }
        const [c, s] = [Math.cos(place.spin), Math.sin(place.spin)];
        sun.position.set(SUN[0] * c + SUN[2] * s, SUN[1], -SUN[0] * s + SUN[2] * c);
      },
      dispose() {
        mats.dispose();
        sky.dispose();
        for (const m of faded.values()) m.dispose();
      },
    };
  };
})(window.AR = window.AR || {});
