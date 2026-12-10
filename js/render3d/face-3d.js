// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Cute 3D faces, as plain shapes (js/render3d/shapes-3d.js):
//   eyes   - shiny beads set INTO the head, so only a little shows, each
//            with a white sparkle, on a coloured iris lying flat on the head
//            (amber for cats, icy blue for the wolf...; birds keep plain
//            black beads), under a slanted, determined brow (as in 2D).
//            Some animals have their own kind:
//            goats and rams a golden eye with a sideways bar pupil, snakes
//            and dragons a golden eye with a slit. (Big white cartoon eyes
//            with big pupils stick out of the face and look scary.)
//   cheeks - rosy ovals lying flat on the sides of the face
//   smile  - a small curve, unless a beak, snout or muzzle is over the mouth
// Eye shapes carry `eye` (the eye's centre: they blink by squashing there,
// js/render3d/rig-3d.js) and the sparkle `shine` (hidden while eyes are shut).
(function (AR) {
  'use strict';

  const { ball, tube, RIG, OUTLINE, WHITE } = AR.shapes3d;

  const BEAD = Object.freeze({ r: 5.2, inset: 2.2, color: '#22141c' });
  const IRIS = Object.freeze({ r: 5.6, color: '#f2c14e' });
  const SHINE_R = 1.5;
  const CHEEK = Object.freeze({ size: [6, 3.8, 1.2], color: '#ff8fa8' });
  const SMILE_R = 1.3;
  const EYE_DIR = Object.freeze([0.69, 0.16, 0.69]);   // where the eyes look out of the head (near side)
  const CHEEK_DIR = Object.freeze([0.62, -0.3, 0.72]);
  // Iris colours by animal (a flat ring around the bead); animals not listed keep a plain bead.
  AR.IRIS_3D = Object.freeze({
    lion: '#e9a83b', tiger: '#e9a83b', wolf: '#8fd0e6', dog: '#8b5a2b', monkey: '#8b5a2b', porcupine: '#8b5a2b',
    pig: '#8a5a44', horse: '#6b4026', ox: '#6b4026', unicorn: '#b07ce8', rabbit: '#d86a8a', rat: '#d9465c',
    elephant: '#7a5a3a', shark: '#5aa0b8', dolphin: '#4a7ad0', fish: '#3a3a3a', turtle: '#c08a2a',
  });
  const IRIS_RING = Object.freeze({ r: 6.9, flat: 1.4 });
  const BROW = Object.freeze({ r: 1.7, lift: [0.3, 0.42], spread: 0.2 });

  // Each animal's own kind of eye (the rest have beads).
  AR.EYE_KINDS_3D = Object.freeze({ goat: 'bar', ram: 'bar', snake: 'slit', dragon: 'slit' });
  // Face parts over the mouth: no smile drawn under them.
  const COVERS_MOUTH = new Set(['snout', 'beak', 'hookBeak', 'bentBeak', 'wideMouth', 'trunk', 'fishLips', 'dolphinBeak',
    'wolfSnout', 'dogSnout', 'snakeSnout', 'longMuzzle', 'tigerMuzzle', 'unicornMuzzle', 'ramFace', 'monkeyFace',
    'dragonSnout', 'lionMuzzle', 'turtleBeak', 'ratSnout', 'sharkSnout']);
  // Parts with eyes of their own. The crab's eyes are on stalks; an animal that
  // borrows the stalks keeps its own eyes too.
  const OWN_EYES = new Set(['bigEyes', 'monkeyFace']);

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const times = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
  const unit = (v) => times(v, 1 / Math.hypot(...v));

  // A surface to put a face on: a (squashed) ball, { at, r: [rx, ry, rz] }.
  const HEAD = Object.freeze({ at: [RIG.head.x, RIG.head.y, 0], r: [RIG.head.r, RIG.head.r, RIG.head.r] });
  const surface = (at, r) => ({ at, r: Array.isArray(r) ? r : [r, r, r] });

  // The point where direction `dir` from the centre meets the surface, moved `inset` inwards.
  function onSurface(s, dir, inset = 0) {
    const d = unit(dir);
    const k = 1 / Math.hypot(d[0] / s.r[0], d[1] / s.r[1], d[2] / s.r[2]);
    return add(s.at, times(d, k - inset));
  }
  // The way straight out of the surface at that point.
  function outward(s, dir) {
    const p = onSurface(s, dir);
    return unit([0, 1, 2].map((i) => (p[i] - s.at[i]) / s.r[i] ** 2));
  }

  // One eye looking out along `dir` (side +1 near the camera, -1 far).
  function eye(s, dir, kind = 'bead', size = 1) {
    const out = unit(dir);
    const at = onSurface(s, dir, BEAD.inset * size);
    const tag = { eye: at, bone: 'head' };
    const shine = ball(add(at, times(unit([out[0] * 0.4, 0.75, out[2]]), (kind === 'bead' ? BEAD.r : IRIS.r) * size * 0.8)),
      SHINE_R * size, WHITE, { ...tag, shine: true });
    if (kind === 'bead') return [ball(at, BEAD.r * size, BEAD.color, tag), shine];
    if (kind.startsWith('#')) { // a bead on a coloured iris (kind is the iris colour)
      const ring = ball(onSurface(s, dir, -0.2), [IRIS_RING.r * size, IRIS_RING.r * size, IRIS_RING.flat], kind, { ...tag, face: outward(s, dir) });
      return [ring, ball(at, BEAD.r * size, BEAD.color, tag), shine];
    }
    const pupil = kind === 'bar' ? [3.8, 1.3, 1] : [1.2, 3.8, 1];
    return [
      ball(at, IRIS.r * size, IRIS.color, tag),
      ball(add(at, times(out, IRIS.r * size * 0.92)), times(pupil, size), OUTLINE, { ...tag, face: out }),
      shine,
    ];
  }

  // A pair of eyes on a surface (both sides).
  const eyes = (s = HEAD, { kind = 'bead', size = 1, dir = EYE_DIR } = {}) =>
    [1, -1].flatMap((side) => eye(s, [dir[0], dir[1], dir[2] * side], kind, size));

  // A slanted brow above each eye, lower at the front: a determined look.
  const brows = (s = HEAD, dir = EYE_DIR) => [1, -1].map((side) => {
    const [front, back] = [[dir[0] + BROW.spread, dir[1] + BROW.lift[0], dir[2] * 0.75], [dir[0] - BROW.spread, dir[1] + BROW.lift[1], dir[2] * 1.2]]
      .map((d) => onSurface(s, [d[0], d[1], d[2] * side], -0.6));
    return tube([front, back], BROW.r, OUTLINE, { bone: 'head', ink: false });
  });

  const cheeks = (s = HEAD) => [1, -1].map((side) => {
    const dir = [CHEEK_DIR[0], CHEEK_DIR[1], CHEEK_DIR[2] * side];
    return ball(onSurface(s, dir, -0.2), CHEEK.size, CHEEK.color, { bone: 'head', face: outward(s, dir) });
  });

  // A small smile across the front, curving down in the middle.
  const smile = (s = HEAD, { y = -0.42, width = 0.3 } = {}) => [tube([-1, -0.5, 0, 0.5, 1].map((t) => {
    const dy = y - 0.08 * (1 - t * t);
    const dz = t * width;
    return onSurface(s, [Math.sqrt(1 - dy * dy - dz * dz), dy, dz], -0.3);
  }), SMILE_R, OUTLINE, { bone: 'head' })];

  // The face for a fighter's look: eyes (unless a part brings its own), cheeks and a smile.
  AR.face3d = function (look) {
    const parts = ['back', 'mid', 'face'].flatMap((layer) => look.layers[layer]).map((p) => p.name);
    const kind = AR.EYE_KINDS_3D[look.animal] || AR.IRIS_3D[look.animal] || 'bead';
    const ownEyes = parts.some((p) => OWN_EYES.has(p)) || look.animal === 'crab';
    return [
      ...(ownEyes ? [] : [...eyes(HEAD, { kind }), ...brows()]),
      ...cheeks(),
      ...(parts.some((p) => COVERS_MOUTH.has(p)) ? [] : smile()),
    ];
  };

  AR.faceKit3d = Object.freeze({ HEAD, BEAD, surface, onSurface, outward, eye, eyes, brows, cheeks, smile });
})(window.AR = window.AR || {});
