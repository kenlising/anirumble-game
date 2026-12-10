// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Turns the 3D mode's shapes (plain data, js/render3d/shapes-3d.js) into
// Three.js meshes. T is the THREE library (js/render3d/three-loader.js).
// Animals use smooth shading (soft and round); scenery uses flat shading
// (a toy, low-poly look). Shapes with the same colour and look share one
// material, and spheres share one geometry, which keeps phones fast.
(function (AR) {
  'use strict';

  // Drawing order: scenery first, then platforms, shadows, and the fighters on top.
  AR.RENDER_ORDER = Object.freeze({ scenery: 0, platform: 1, shadow: 2, fighter: 3 });

  const UP = [0, 1, 0];
  const Z_AXIS = [0, 0, 1];
  const TUBE_STEPS = 16;

  // Materials by colour and look. flat: scenery; glow: lit-up things (sun, lanterns);
  // under: never hides what is drawn after it (the platforms, which fighters pass in front of).
  AR.createMaterials3d = function (T) {
    const made = new Map();
    const get = (color, { flat = false, glow = false, under = false } = {}) => {
      const key = `${color}|${flat}|${glow}|${under}`;
      if (!made.has(key)) {
        made.set(key, glow ? new T.MeshBasicMaterial({ color, fog: false })
          : new T.MeshLambertMaterial({ color, flatShading: flat, depthWrite: !under }));
      }
      return made.get(key);
    };
    return {
      get,
      all: () => [...made.values()],
      dispose() { for (const m of made.values()) m.dispose(); made.clear(); },
    };
  };

  // Geometries made here, so they can all be freed together.
  AR.createGeometries3d = function (T) {
    const made = [];
    const keep = (g) => { made.push(g); return g; };
    const sphere = keep(new T.SphereGeometry(1, 18, 14));
    const lowSphere = keep(new T.SphereGeometry(1, 9, 7));
    const cylinder = keep(new T.CylinderGeometry(1, 1, 1, 10));
    return {
      keep,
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

  const BUILD = {
    ball(T, s, mat, geo, flat) {
      const m = new T.Mesh(geo.sphere(flat), mat);
      const r = Array.isArray(s.r) ? s.r : [s.r, s.r, s.r];
      m.scale.set(...r);
      m.position.set(...s.at);
      if (s.rot) m.rotation.set(...s.rot);
      return m;
    },
    cone(T, s, mat, geo) {
      const m = new T.Mesh(geo.keep(new T.ConeGeometry(s.r, s.h, s.seg || 12)), mat);
      const d = vec(T, s.dir).normalize();
      m.position.set(s.at[0] + d.x * s.h / 2, s.at[1] + d.y * s.h / 2, s.at[2] + d.z * s.h / 2);
      aim(T, m, s.dir);
      return m;
    },
    tube(T, s, mat, geo) {
      const group = new T.Group();
      if (s.path.length === 2) {
        const rod = new T.Mesh(geo.cylinder, mat);
        AR.placeRod3d(T, rod, s.path[0], s.path[1], s.r);
        group.add(rod);
      } else {
        const curve = new T.CatmullRomCurve3(s.path.map((p) => vec(T, p)));
        group.add(new T.Mesh(geo.keep(new T.TubeGeometry(curve, TUBE_STEPS, s.r, 8, false)), mat));
      }
      for (const end of [s.path[0], s.path[s.path.length - 1]]) { // rounded ends
        const cap = new T.Mesh(geo.sphere(false), mat);
        cap.scale.set(s.r, s.r, s.r);
        cap.position.set(...end);
        group.add(cap);
      }
      return group;
    },
    box(T, s, mat, geo) {
      const m = new T.Mesh(geo.keep(new T.BoxGeometry(...s.size)), mat);
      m.position.set(...s.at);
      if (s.rot) m.rotation.set(...s.rot);
      return m;
    },
    ring(T, s, mat, geo) {
      const m = new T.Mesh(geo.keep(new T.TorusGeometry(s.r, s.tube, 8, 24)), mat);
      m.position.set(...s.at);
      aim(T, m, s.axis, Z_AXIS);
      return m;
    },
    fin(T, s, mat, geo) {
      const outline = new T.Shape(s.pts.map(([x, y]) => new T.Vector2(x, y)));
      const m = new T.Mesh(geo.keep(new T.ExtrudeGeometry(outline, { depth: s.depth, bevelEnabled: false })), mat);
      m.position.set(0, 0, s.z - s.depth / 2);
      return m;
    },
  };

  // One shape as a mesh (or a small group). matFor(shape) picks its material.
  AR.mesh3d = function (T, shape, matFor, geo, flat = false) {
    const obj = BUILD[shape.shape](T, shape, matFor(shape), geo, flat);
    obj.userData.show = shape.show || null;
    return obj;
  };
})(window.AR = window.AR || {});
