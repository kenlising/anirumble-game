// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Turns the 3D mode's shapes (plain data, js/render3d/shapes-3d.js) into
// Three.js meshes. T is the THREE library (js/render3d/three-loader.js).
// Animals get a cartoon look: shading in 3 steps (light, middle, dark) instead
// of a smooth blend, and a dark ink outline, made by drawing a slightly bigger,
// inside-out copy of each part behind it so only its edge shows. Tiny bits
// (eyes, cheeks, nostrils, thin stripes) get no outline, so they stay clean.
// Each animal part wears its coat (fur, feathers, scales...: js/render3d/coat-3d.js)
// as a texture and as fine bumps, so it is not smooth like plastic.
// Scenery uses flat shading (a toy, low-poly look). Shapes with the same colour
// and look share one material, and spheres share one geometry, which keeps phones fast.
(function (AR) {
  'use strict';

  // Drawing order: scenery first, then platforms, shadows, and the fighters on top.
  AR.RENDER_ORDER = Object.freeze({ scenery: 0, platform: 1, shadow: 2, fighter: 3 });

  const UP = [0, 1, 0];
  const Z_AXIS = [0, 0, 1];
  const TUBE_STEPS = 16;
  const FIN_TILE = 40;
  const TOON_STEPS = Object.freeze([150, 205, 255]); // the 3 shading steps, dark to light (of 255)
  const COAT_BUMP = 1.2; // how deep a coat's strands and scales look
  AR.INK_3D = Object.freeze({ width: 2.4, color: AR.shapes3d.OUTLINE }); // outline thickness, game pixels

  // Whether a shape gets an outline: not eyes, cheeks or other tiny or flat bits.
  AR.inked3d = function (s) {
    if (s.ink === false || s.soft || s.eye || s.face || s.show) return false; // soft: fur, with no hard edge
    if (s.shape === 'ball') return Math.max(...(Array.isArray(s.r) ? s.r : [s.r])) >= 4.5;
    if (s.shape === 'tube') return s.r >= 2;
    if (s.shape === 'cone') return s.r >= 3;
    if (s.shape === 'ring') return s.tube >= 3;
    if (s.shape === 'box') return Math.min(...s.size) >= 4;
    return true; // fins
  };

  // Materials by colour and look. toon: an animal's cartoon shading (coat: its texture); flat: scenery;
  // glow: lit-up things (sun, lanterns, eyes); under: never hides what is drawn
  // after it (the platforms, which fighters pass in front of).
  AR.createMaterials3d = function (T) {
    const made = new Map();
    let steps = null; // the toon shading's steps, as a tiny picture
    const toonSteps = () => {
      if (!steps) {
        steps = new T.DataTexture(new Uint8Array(TOON_STEPS), TOON_STEPS.length, 1, T.RedFormat);
        steps.minFilter = T.NearestFilter;
        steps.magFilter = T.NearestFilter;
        steps.needsUpdate = true;
      }
      return steps;
    };
    // Each coat as a tiling texture, made once (grey: it darkens the colour where the picture is dark).
    const coats = new Map();
    const coatTexture = (kind) => {
      if (!coats.has(kind)) {
        const grey = AR.coatPixels(kind);
        const rgba = new Uint8Array(grey.length * 4);
        grey.forEach((g, i) => rgba.set([g, g, g, 255], i * 4));
        const tex = new T.DataTexture(rgba, AR.COAT_SIZE, AR.COAT_SIZE, T.RGBAFormat);
        tex.wrapS = T.RepeatWrapping;
        tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(...AR.COAT_REPEAT[kind]);
        tex.magFilter = T.LinearFilter;
        tex.minFilter = T.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        coats.set(kind, tex);
      }
      return coats.get(kind);
    };
    const build = (color, { flat, glow, under, toon, coat }) => {
      if (glow) return new T.MeshBasicMaterial({ color, fog: false });
      if (toon && coat) {
        const tex = coatTexture(coat);
        return new T.MeshToonMaterial({ color, gradientMap: toonSteps(), map: tex, bumpMap: tex, bumpScale: COAT_BUMP });
      }
      if (toon) return new T.MeshToonMaterial({ color, gradientMap: toonSteps() });
      return new T.MeshLambertMaterial({ color, flatShading: flat, depthWrite: !under });
    };
    const get = (color, { flat = false, glow = false, under = false, toon = false, coat = null } = {}) => {
      const key = `${color}|${flat}|${glow}|${under}|${toon}|${coat}`;
      if (!made.has(key)) made.set(key, build(color, { flat, glow, under, toon, coat }));
      return made.get(key);
    };
    // The outline: dark, and only its inside (back faces) drawn.
    const ink = () => {
      if (!made.has('ink')) made.set('ink', new T.MeshBasicMaterial({ color: AR.INK_3D.color, side: T.BackSide }));
      return made.get('ink');
    };
    return {
      get,
      ink,
      all: () => [...made.values()],
      dispose() {
        for (const m of made.values()) m.dispose();
        made.clear();
        steps?.dispose();
        steps = null;
        for (const tex of coats.values()) tex.dispose();
        coats.clear();
      },
    };
  };

  // Geometries made here, so they can all be freed together.
  AR.createGeometries3d = function (T) {
    const made = [];
    const keep = (g) => { made.push(g); return g; };
    const sphere = keep(new T.SphereGeometry(1, 18, 14));
    const lowSphere = keep(new T.SphereGeometry(1, 9, 7));
    const cylinder = keep(new T.CylinderGeometry(1, 1, 1, 10));
    const tuft = keep(new T.ConeGeometry(1, 1, 8)); // one for every soft tuft of fur, stretched to size
    return {
      keep,
      tuft,
      sphere: (flat) => (flat ? lowSphere : sphere),
      cylinder,
      dispose() { for (const g of made) g.dispose(); made.length = 0; },
    };
  };

  const vec = (T, [x, y, z]) => new T.Vector3(x, y, z);
  // Turns `obj` so its local `from` axis points along `dir`.
  function aim(T, obj, dir, from = UP) {
    const d = vec(T, dir);
    if (d.lengthSq() === 0) return;
    obj.quaternion.setFromUnitVectors(vec(T, from), d.normalize());
  }

  // A straight rod from a to b (a unit cylinder, stretched and turned).
  AR.placeRod3d = function (T, mesh, a, b, r) {
    const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(...dir) || 0.001;
    mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    mesh.scale.set(r, len, r);
    aim(T, mesh, dir);
  };

  // Outlines on stretched meshes (a ball, or a limb's rod): a copy inside it,
  // stretched by `grow` on each axis so the edge is `width` thick all round.
  AR.addInk3d = function (T, mesh, geometry, ink, grow) {
    const hull = new T.Mesh(geometry, ink);
    hull.scale.set(...grow);
    mesh.add(hull);
    return hull;
  };
  const growBy = (radii, w) => radii.map((r) => (r + w) / r);

  // Each builder: (T, shape, material, geometries, flat, ink) where ink is the
  // outline material, or null for none.
  const W = () => AR.INK_3D.width;
  const BUILD = {
    ball(T, s, mat, geo, flat, ink) {
      const m = new T.Mesh(geo.sphere(flat), mat);
      const r = Array.isArray(s.r) ? s.r : [s.r, s.r, s.r];
      m.scale.set(...r);
      m.position.set(...s.at);
      if (s.rot) m.rotation.set(...s.rot);
      if (s.face) aim(T, m, s.face, Z_AXIS); // lie flat against the surface
      if (ink) AR.addInk3d(T, m, geo.sphere(flat), ink, growBy(r, W()));
      return m;
    },
    cone(T, s, mat, geo, flat, ink) {
      const seg = s.seg || 12;
      const m = s.soft ? new T.Mesh(geo.tuft, mat) : new T.Mesh(geo.keep(new T.ConeGeometry(s.r, s.h, seg)), mat);
      if (s.soft) m.scale.set(s.r, s.h, s.r);
      const d = vec(T, s.dir).normalize();
      m.position.set(s.at[0] + d.x * s.h / 2, s.at[1] + d.y * s.h / 2, s.at[2] + d.z * s.h / 2);
      aim(T, m, s.dir);
      if (ink) m.add(new T.Mesh(geo.keep(new T.ConeGeometry(s.r + W(), s.h + W() * 2, seg)), ink));
      return m;
    },
    tube(T, s, mat, geo, flat, ink) {
      const group = new T.Group();
      if (s.path.length === 2) {
        const rod = new T.Mesh(geo.cylinder, mat);
        AR.placeRod3d(T, rod, s.path[0], s.path[1], s.r);
        if (ink) AR.addInk3d(T, rod, geo.cylinder, ink, [(s.r + W()) / s.r, 1, (s.r + W()) / s.r]);
        group.add(rod);
      } else {
        const curve = new T.CatmullRomCurve3(s.path.map((p) => vec(T, p)));
        group.add(new T.Mesh(geo.keep(new T.TubeGeometry(curve, TUBE_STEPS, s.r, 8, false)), mat));
        if (ink) group.add(new T.Mesh(geo.keep(new T.TubeGeometry(curve, TUBE_STEPS, s.r + W(), 8, false)), ink));
      }
      for (const end of [s.path[0], s.path[s.path.length - 1]]) { // rounded ends
        const cap = new T.Mesh(geo.sphere(false), mat);
        cap.scale.set(s.r, s.r, s.r);
        cap.position.set(...end);
        if (ink) AR.addInk3d(T, cap, geo.sphere(false), ink, growBy([s.r, s.r, s.r], W()));
        group.add(cap);
      }
      return group;
    },
    box(T, s, mat, geo, flat, ink) {
      const m = new T.Mesh(geo.keep(new T.BoxGeometry(...s.size)), mat);
      m.position.set(...s.at);
      if (s.rot) m.rotation.set(...s.rot);
      if (ink) m.add(new T.Mesh(geo.keep(new T.BoxGeometry(...s.size.map((v) => v + W() * 2))), ink));
      return m;
    },
    ring(T, s, mat, geo, flat, ink) {
      const m = new T.Mesh(geo.keep(new T.TorusGeometry(s.r, s.tube, 8, 24)), mat);
      m.position.set(...s.at);
      aim(T, m, s.axis, Z_AXIS);
      if (ink) m.add(new T.Mesh(geo.keep(new T.TorusGeometry(s.r, s.tube + W(), 8, 24)), ink));
      return m;
    },
    fin(T, s, mat, geo, flat, ink) {
      const outline = new T.Shape(s.pts.map(([x, y]) => new T.Vector2(x, y)));
      const shape = geo.keep(new T.ExtrudeGeometry(outline, { depth: s.depth, bevelEnabled: false }));
      const uv = shape.attributes.uv;
      for (let i = 0; i < uv.array.length; i++) uv.array[i] /= FIN_TILE; // its coat tiles once per FIN_TILE pixels
      shape.translate(0, 0, -s.depth / 2); // centred on its depth
      const m = new T.Mesh(shape, mat);
      if (s.at) { // its points are about `at`, and it is turned by rot (ears, feathers)
        m.position.set(...s.at);
        if (s.rot) m.rotation.set(...s.rot);
      } else m.position.set(0, 0, s.z);
      if (ink) { // the same outline, bevelled out by the ink's width on every side
        const bevel = { depth: s.depth, bevelEnabled: true, bevelThickness: W(), bevelSize: W(), bevelSegments: 1 };
        m.add(new T.Mesh(geo.keep(new T.ExtrudeGeometry(outline, bevel).translate(0, 0, -s.depth / 2)), ink));
      }
      return m;
    },
  };

  // One shape as a mesh (or a small group). matFor(shape) picks its material;
  // ink: the outline material, for shapes that get one (AR.inked3d), or null.
  AR.mesh3d = function (T, shape, matFor, geo, flat = false, ink = null) {
    const obj = BUILD[shape.shape](T, shape, matFor(shape), geo, flat, ink && AR.inked3d(shape) ? ink : null);
    obj.userData.show = shape.show || null;
    return obj;
  };
})(window.AR = window.AR || {});
