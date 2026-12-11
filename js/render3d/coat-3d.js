// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Coats: the fine texture on a 3D animal's skin, so it isn't smooth plastic:
// strands of fur, curls of wool, rows of feathers, scales, wrinkly skin,
// sleek skin, hard shell, the grain of horn and beak, the rays of a fin.
// Each coat is a small tiling picture, drawn here as plain numbers (made the
// same every time, no image files): how much it darkens the part's colour at
// each point. js/render3d/three-build.js lays it on as a texture and as
// bumps, so the light catches the strands and scales.
//   AR.coatOf(animalId)       -> the coat of its body
//   AR.coatOfPart(name)       -> a part's own coat (horns, fins...), or null: the body's
//   AR.coatPixels(kind)       -> Uint8Array, COAT_SIZE x COAT_SIZE, 255 = the colour itself
//   AR.COAT_REPEAT[kind]      -> how many times it tiles round a ball (across, down)
(function (AR) {
  'use strict';

  const SIZE = 128;
  AR.COAT_SIZE = SIZE;

  const BODY = Object.freeze({
    fur: ['lion', 'tiger', 'rabbit', 'dog', 'wolf', 'monkey', 'rat', 'ox', 'horse', 'goat', 'unicorn', 'porcupine'],
    wool: ['ram'],
    feathers: ['chicken', 'parrot', 'flamingo'],
    scales: ['snake', 'dragon', 'fish'],
    skin: ['pig', 'elephant', 'frog', 'turtle'],
    sleek: ['shark', 'dolphin'],
    shell: ['crab', 'scorpion'],
  });
  const PARTS = Object.freeze({
    horn: ['turtleBeak', 'oxHorns', 'curledHorns', 'ramHorns', 'antlers', 'unicornHorn', 'tusks', 'beak', 'hookBeak', 'bentBeak', 'quills', 'dragonSpines'],
    shell: ['shell', 'carapace', 'pincers', 'crabLegs', 'stingerTail', 'armorBands', 'scorpionClaws'],
    fin: ['dorsalFin', 'sharkTail', 'dolphinFin', 'dolphinTail', 'fishFin', 'fishTail'],
    feathers: ['wings', 'tailFeathers', 'flamingoTail', 'parrotTail', 'crest'],
    fur: ['mane', 'dragonMane', 'horseMane', 'unicornMane', 'horseTail', 'unicornTail', 'goatBeard', 'wolfTail', 'waggyTail', 'puffTail', 'tuftTail', 'lionTail', 'tigerTail'],
    wool: ['woolCoat'],
    scales: ['stripes', 'hood', 'snakeSnout'],
    skin: ['comb', 'wattle', 'snout', 'trunk', 'elephantEars'],
  });
  const byName = (table) => new Map(Object.entries(table).flatMap(([kind, names]) => names.map((n) => [n, kind])));
  const BODY_OF = byName(BODY);
  const PART_OF = byName(PARTS);

  // vane: a single feather's (js/render3d/shapes-3d.js feather), named by the shape itself.
  AR.COATS = Object.freeze([...new Set([...Object.keys(BODY), ...Object.keys(PARTS), 'vane'])]);
  AR.coatOf = (animalId) => BODY_OF.get(animalId) || 'fur';
  AR.coatOfPart = (name) => PART_OF.get(name) || null;

  // Round a ball, a tile is about square when it tiles twice as often across as down.
  AR.COAT_REPEAT = Object.freeze({
    fur: [6, 3], wool: [5, 2.5], feathers: [3, 2], scales: [4, 2], skin: [3, 1.5],
    sleek: [2, 1], shell: [3, 1.5], horn: [1, 3], fin: [1, 1], vane: [1, 1],
  });

  // ---- Drawing on a tiling picture of brightness (1: the colour, less: darker) ----
  function canvas(base) {
    const px = new Float32Array(SIZE * SIZE).fill(base);
    const wrap = (v) => ((Math.round(v) % SIZE) + SIZE) % SIZE;
    const set = (x, y, v, blend = 1) => {
      const i = wrap(y) * SIZE + wrap(x);
      px[i] = px[i] * (1 - blend) + v * blend;
    };
    const line = (x0, y0, x1, y1, v0, v1 = v0) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let k = 0; k <= n; k++) set(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, v0 + ((v1 - v0) * k) / n, 0.8);
    };
    const dot = (x, y, r, v) => {
      for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
        const d = Math.hypot(dx, dy) / r;
        if (d <= 1) set(x + dx, y + dy, v, 1 - d * d);
      }
    };
    return { px, set, line, dot };
  }
  // Seeded, so every coat comes out the same on every computer (and in the tests).
  const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // Rows of overlapping rounded tips (feathers, scales): cell w x h (each dividing the tile,
  // so it tiles without a seam), every other row shifted half a cell.
  function scallops(w, h, { edge, shaft = 0, shine = 0 }) {
    const c = canvas(1);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const row = Math.floor(y / h);
      const u = (((x + (row % 2) * (w / 2)) % w) - w / 2) / (w / 2); // -1..1 across the cell
      const v = (y % h) / h;                                         // 0 (top) .. 1 (the tip)
      const d = Math.hypot(u, v);                                    // 1: the rounded edge
      let b = 1 - edge * smooth(0.75, 1, d) - shine * v * 0.5 + shine * 0.25;
      if (shaft && Math.abs(u) < 0.12) b -= shaft * (1 - v);
      c.px[y * SIZE + x] = b;
    }
    return c.px;
  }

  const DRAW = {
    // Thousands of short strands hanging down, darker at the root, light at the tip.
    fur() {
      const c = canvas(0.9);
      const rand = seeded(11);
      for (let n = 0; n < 2600; n++) {
        const [x, y] = [rand() * SIZE, rand() * SIZE];
        const a = Math.PI / 2 + (rand() - 0.5) * 0.5;
        const len = 7 + rand() * 9;
        c.line(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 0.66 + rand() * 0.1, 0.98 + rand() * 0.02);
      }
      return c.px;
    },
    // Tight little curls.
    wool() {
      const c = canvas(0.86);
      const rand = seeded(23);
      for (let n = 0; n < 260; n++) {
        const [x, y, r] = [rand() * SIZE, rand() * SIZE, 3 + rand() * 3];
        c.dot(x, y, r, 1);
        for (let k = 0; k < 18; k++) c.set(x + Math.cos(k / 2.9) * r, y + Math.sin(k / 2.9) * r, 0.7, 0.6);
      }
      return c.px;
    },
    feathers: () => scallops(32, 32, { edge: 0.24, shaft: 0.1, shine: 0.18 }),
    scales: () => scallops(32, 16, { edge: 0.28, shine: 0.14 }),
    // Pores and soft creases.
    skin() {
      const c = canvas(0.95);
      const rand = seeded(37);
      for (let n = 0; n < 700; n++) c.dot(rand() * SIZE, rand() * SIZE, 0.6 + rand() * 0.8, 0.8);
      for (let n = 0; n < 22; n++) {
        const [x, y, len] = [rand() * SIZE, rand() * SIZE, 14 + rand() * 30];
        let [px, py] = [x, y];
        for (let k = 1; k <= len; k++) {
          const [nx, ny] = [x + k, y + Math.sin(k * 0.25 + n) * 2];
          c.line(px, py, nx, ny, 0.8);
          [px, py] = [nx, ny];
        }
      }
      return c.px;
    },
    // Sleek skin (sharks, dolphins): a soft dappling and a faint sheen.
    sleek() {
      const c = canvas(1);
      const rand = seeded(41);
      for (let n = 0; n < 90; n++) c.dot(rand() * SIZE, rand() * SIZE, 5 + rand() * 8, 0.9 + rand() * 0.05);
      for (let n = 0; n < 300; n++) c.dot(rand() * SIZE, rand() * SIZE, 0.7, 0.86);
      return c.px;
    },
    // A hard shell: pitted, with ridges across.
    shell() {
      const c = canvas(0.96);
      const rand = seeded(53);
      for (let y = 0; y < SIZE; y += 16) for (let x = 0; x < SIZE; x++) { c.set(x, y, 0.72, 0.9); c.set(x, y + 1, 1, 0.6); }
      for (let n = 0; n < 500; n++) c.dot(rand() * SIZE, rand() * SIZE, 0.6 + rand() * 0.7, 0.8);
      return c.px;
    },
    // Horn and beak: growth rings round it, and fine streaks along it.
    horn() {
      const c = canvas(0.95);
      const rand = seeded(67);
      for (let y = 0; y < SIZE; y += 8) for (let x = 0; x < SIZE; x++) c.set(x, y + Math.sin(x * 0.1) * 1.5, 0.76, 0.85);
      for (let n = 0; n < 60; n++) {
        const x = rand() * SIZE;
        c.line(x, rand() * SIZE, x, rand() * SIZE, 0.88);
      }
      return c.px;
    },
    // A feather's vane: fine barbs slanting out from the shaft, now and then
    // parted (as real feathers split), with a soft sheen along them.
    vane() {
      const c = canvas(0.97);
      const rand = seeded(79);
      for (let y = -SIZE; y < SIZE * 2; y += 4) { // 4 divides the tile, so no seam
        const v = rand() < 0.08 ? 0.62 : 0.8 + rand() * 0.06; // a parting, now and then
        c.line(0, y, SIZE, y + SIZE * 0.5, v);
      }
      return c.px;
    },
    // A fin: rays fanning out to its edge.
    fin() {
      const c = canvas(1);
      for (let x = 0; x < SIZE; x += 10) for (let y = 0; y < SIZE; y++) { c.set(x, y, 0.74, 0.9); c.set(x + 1, y, 0.86, 0.7); }
      return c.px;
    },
  };

  const made = new Map();
  AR.coatPixels = function (kind) {
    if (!DRAW[kind]) throw new Error(`Unknown coat: ${kind}`);
    if (!made.has(kind)) {
      const px = DRAW[kind]();
      made.set(kind, Uint8Array.from(px, (v) => Math.round(255 * Math.min(1, Math.max(0, v)))));
    }
    return made.get(kind);
  };
})(window.AR = window.AR || {});
