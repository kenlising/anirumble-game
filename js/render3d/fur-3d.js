// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fur that stands out from the skin: soft tufts (js/render3d/shapes-3d.js tuft,
// no outline, wearing the fur coat) spread evenly over a furry animal, so the
// whole animal looks equally furry: all over the body (pale on its chest),
// over the back and sides of the head (never the face), and round its wrists
// and ankles. How shaggy depends on the animal, and is the same everywhere on
// it: a wolf's thick coat, with a ruff on its cheeks; a horse's short sleek one.
//   AR.fur3d(look)              -> tufts on the body and head (none without fur)
//   AR.furCuffs(look, end, r)   -> tufts round a wrist or ankle ('hand' / 'foot'), limb radius r
//   AR.FUR_FLUFF[animal]        -> how shaggy (0..1)
(function (AR) {
  'use strict';

  const { tuft, lie, onHead, pair, RIG } = AR.shapes3d;

  // How shaggy each furry animal is (0: sleek, 1: very). Others have no fur to show.
  const FLUFF = Object.freeze({
    wolf: 1, dog: 0.8, rabbit: 0.8, goat: 0.7, monkey: 0.7, rat: 0.6, porcupine: 0.6,
    tiger: 0.6, lion: 0.6, ox: 0.4, horse: 0.25, unicorn: 0.25,
  });
  AR.FUR_FLUFF = FLUFF;
  const RUFF = 0.6; // this shaggy or more: a ruff of longer fur on the cheeks
  const BELLY = Object.freeze({ at: [RIG.body.x + 14, RIG.body.y - 6, 0], r: [22, 30, 25] }); // as in animal-model.js
  // The head, as drawn (scaled up 1.25 about the neck: js/render3d/rig-3d.js).
  const HEAD_DRAWN = Object.freeze({ at: [RIG.head.x, 104 + (RIG.head.y - 104) * 1.25, 0], r: RIG.head.r * 1.25 });

  // n directions spread evenly round a sphere (a golden-angle spiral).
  const spread = (n) => Array.from({ length: n }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
  });
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  // On an ellipsoid (centre, radii) in direction d: the point (sunk a little) and the way out.
  const onEllipsoid = (at, r, d, sink = 2.5) => {
    const out = norm(d.map((v, i) => v / r[i]));
    return { at: at.map((v, i) => v + d[i] * r[i] - out[i] * sink), out };
  };
  const inside = (p, at, r) => p.reduce((sum, v, i) => sum + ((v - at[i]) / r[i]) ** 2, 0) < 1;
  // One animal's tuft size: [radius, length].
  const sizeOf = (k) => [2.5 + 2.5 * k, 5 + 8 * k];

  AR.fur3d = function (look) {
    const k = FLUFF[look.animal] || 0;
    if (!k) return [];
    const c = look.colors;
    const [r, h] = sizeOf(k);
    const B = RIG.body;
    const bodyR = [B.rx, B.ry, B.rz];
    const shapes = [];
    // All over the body: not where the belly patch, the head or the legs cover it.
    for (const d of spread(Math.round(30 + 40 * k))) {
      if (d[1] < -0.72) continue; // between the legs
      const p = onEllipsoid([B.x, B.y, 0], bodyR, d);
      if (inside(p.at, BELLY.at, BELLY.r) || Math.hypot(...p.at.map((v, i) => v - HEAD_DRAWN.at[i])) < HEAD_DRAWN.r) continue;
      shapes.push(tuft(p.at, r, h, lie(p.out), c.body, { bone: 'body' }));
    }
    // The chest and belly: the same fur, pale.
    for (const d of spread(Math.round(14 + 20 * k))) {
      if (d[0] < 0.35 || d[1] < -0.8) continue; // only its front shows
      const p = onEllipsoid(BELLY.at, BELLY.r, d);
      shapes.push(tuft(p.at, r, h, lie(p.out), c.belly, { bone: 'body' }));
    }
    // The back, top and sides of the head, never the face (or under the chin).
    const headR = RIG.head.r;
    for (const d of spread(Math.round(16 + 22 * k))) {
      if (d[0] > 0.2 || d[1] < -0.6) continue;
      const at = onHead(d[0] * (headR - 2), -d[1] * (headR - 2), d[2] * (headR - 2));
      shapes.push(tuft(at, r * 0.9, h * 0.9, lie(d), c.body, { bone: 'head' }));
    }
    // A ruff of longer fur on the cheeks, combed back and down like the rest.
    if (k >= RUFF) {
      shapes.push(...pair((s) => [[-12, 16], [-20, 6], [-4, 22], [-22, -6]].map(([dx, dy]) => {
        const z = s * Math.sqrt(Math.max(0, (headR - 2) ** 2 - dx * dx - dy * dy));
        const out = norm([dx, -dy, z]);
        return tuft(onHead(dx, dy, z), r * 1.15, h * 1.2, lie(out, [-1, -0.8, 0]), c.body, { bone: 'head' });
      })));
    }
    return shapes;
  };

  // Tufts round the wrist (a hand) or the ankle (a foot, just above it), so the
  // limbs are as furry as the body. r: the limb's radius.
  AR.furCuffs = function (look, end, limbR) {
    const k = FLUFF[look.animal] || 0;
    if (!k) return [];
    const [r, h] = sizeOf(k);
    const y = end === 'foot' ? 9 : 5;
    return Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const out = [Math.cos(a), 0, Math.sin(a)];
      return tuft([out[0] * (limbR - 1), y, out[2] * (limbR - 1)], r * 0.85, h * 0.8, [out[0], -0.7, out[2]], look.colors.body);
    });
  };
})(window.AR = window.AR || {});
