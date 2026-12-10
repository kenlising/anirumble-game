// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The 3D versions of the stages (the 2D ones are in js/world/stages/), as plain
// data, in the same colours. The fight happens on the 2D game's line
// (x 0-1280, depth 0); scenery stands behind it (negative z) and around it.
// Units: game pixels, x across as in 2D, y UP from the floor, z depth.
//   sky   - colour stops from the top down (as the 2D sky)
//   fog   - fades far things into the horizon colour
//   floor - its top and edge colours
//   light - sky and ground tint, and the sun's colour
//   props() - scenery shapes (js/render3d/shapes-3d.js); glow: true for lit-up things
(function (AR) {
  'use strict';

  const { ball, cone, tube, box, fin } = AR.shapes3d;
  const { jitter } = AR.scenery;
  const glow = { glow: true };

  // Positions every `step` across the scenery's width (it reaches well past the arena).
  const across = (step, from = -900, to = 2200) => {
    const xs = [];
    for (let x = from; x <= to; x += step) xs.push(x);
    return xs;
  };

  // Rolling hills far behind: big squashed balls half under the floor.
  const hills = (color, z, height, width, step, salt) => across(step, -1600, 2900).map((x, i) =>
    ball([x + jitter(i, salt) * step * 0.4, 0, z], [width, height * (0.7 + jitter(i, salt + 1) * 0.5), width * 0.6], color));

  function farm() {
    const barn = (x, z) => [
      box([x, 110, z], [300, 220, 220], '#5a1f2a'),
      fin([[x - 170, 220], [x, 300], [x + 170, 220]], z, 240, '#5a1f2a'),
      box([x, 55, z + 112], [60, 100, 4], '#2b0f15'),
    ];
    const fence = (z) => [
      ...across(90, -700, 2000).map((x) => box([x, 45, z], [14, 90, 14], '#7a4a2a')),
      box([640, 72, z], [2700, 10, 6], '#7a4a2a'),
      box([640, 38, z], [2700, 10, 6], '#7a4a2a'),
    ];
    return [
      ...hills('#7c3f5e', -2800, 420, 700, 900, 1),
      ...hills('#4f6b3a', -1700, 200, 520, 640, 2),
      ball([1100, 520, -3200], 160, '#fff0b8', glow),
      ...barn(180, -760),
      ...fence(-300),
      ...[[1180, -520], [1320, -640]].map(([x, z]) => ball([x, 50, z], [70, 60, 55], '#e0b450')), // haystacks
    ];
  }

  function beach() {
    const palm = (x, z, lean) => [
      tube([[x, 0, z], [x + lean * 0.4, 150, z], [x + lean, 290, z]], 12, '#8a5a32'),
      ...[0, 1.25, 2.5, 3.75, 5].map((a) => ball([x + lean + Math.cos(a) * 60, 290, z + Math.sin(a) * 60], [80, 12, 26], '#3e9b4a', { rot: [0, -a, -0.25] })),
      ...[-10, 12].map((dx) => ball([x + lean + dx, 278, z + 10], 10, '#6b4423')),
    ];
    return [
      box([640, -2, -2300], [9000, 8, 3800], '#2a7fc9'),
      ball([1900, 0, -3600], [600, 130, 300], '#3f8a5a'),
      ball([980, 560, -3400], 120, '#fff6c8', glow),
      ...palm(60, -420, 60),
      ...palm(1260, -520, -70),
      tube([[860, 0, -480], [860, 210, -480]], 4, '#efe6d8'),
      cone([860, 200, -480], 130, 50, [0, 1, 0], '#ef4b4b'),
      ...[[300, -200], [700, -340], [1000, -260]].map(([x, z]) => ball([x, 2, z], [9, 3, 6], '#f7c6b8')), // shells
    ];
  }

  function snow() {
    const mountain = (x, z, h, r, color) => [cone([x, 0, z], r, h, [0, 1, 0], color, { seg: 6 }),
      cone([x, h * 0.68, z], r * 0.32, h * 0.32, [0, 1, 0], '#f4f8ff', { seg: 6 })];
    const pine = (x, z, size) => [
      tube([[x, 0, z], [x, 40 * size, z]], 9 * size, '#6b4423'),
      cone([x, 30 * size, z], 70 * size, 190 * size, [0, 1, 0], '#2e5a48', { seg: 7 }),
      cone([x, 160 * size, z], 26 * size, 60 * size, [0, 1, 0], '#f4f8ff', { seg: 7 }),
    ];
    return [
      ...across(1100, -1500, 2900).flatMap((x, i) => mountain(x + jitter(i, 3) * 300, -3600, 1300 + jitter(i, 4) * 500, 900, '#8ea3c4')),
      ...across(900, -1100, 2500).flatMap((x, i) => mountain(x + 400, -2600, 800 + jitter(i, 5) * 300, 620, '#6f86ab')),
      ball([1050, 600, -3300], 90, '#fffbea', glow),
      ...[[-60, -520, 1], [140, -760, 1.3], [1180, -600, 1.1], [1380, -880, 1.4], [420, -1100, 1.2], [900, -1200, 1.5]]
        .flatMap(([x, z, s]) => pine(x, z, s)),
    ];
  }

  function temple() {
    const pillar = (x, z) => [
      tube([[x, 0, z], [x, 420, z]], 28, '#8c2a2a'),
      box([x, 8, z], [80, 16, 80], '#3a1a2a'),
      box([x, 420, z], [86, 18, 86], '#f2b544'),
    ];
    const lantern = (x, z) => [tube([[x, 450, z], [x, 360, z]], 1.5, '#3a1a2a'), ball([x, 340, z], [18, 22, 18], '#d8343a', glow),
      ball([x, 318, z], [8, 4, 8], '#f2b544')];
    return [
      ...hills('#1c1238', -2400, 380, 700, 900, 6),
      ball([300, 640, -3300], 130, '#fff4d6', glow),
      ...[-140, 260, 1020, 1420].flatMap((x) => pillar(x, -560)),
      box([640, 440, -560], [1900, 30, 240], '#b8323a'),
      box([640, 470, -560], [1700, 30, 200], '#8c2a2a'),
      ...[100, 440, 840, 1180].flatMap((x) => lantern(x, -480)),
      ...Array.from({ length: 40 }, (_, i) => ball([jitter(i, 7) * 6000 - 2400, 700 + jitter(i, 8) * 1600, -3800], 6, '#fff6d8', glow)), // stars
    ];
  }

  function reef() {
    const branch = (x, z, color, size) => [
      tube([[x, 0, z], [x, 120 * size, z]], 10 * size, color),
      tube([[x, 60 * size, z], [x - 50 * size, 130 * size, z]], 8 * size, color),
      tube([[x, 80 * size, z], [x + 46 * size, 150 * size, z]], 7 * size, color),
    ];
    const weed = (x, z, h) => tube([[x, 0, z], [x + 20, h * 0.35, z], [x - 20, h * 0.7, z], [x + 10, h, z]], 6, '#2fa36b');
    return [
      ...hills('#0f4c73', -2000, 320, 600, 760, 9),
      ...[[40, -420, '#ff7aa8', 1.2], [380, -700, '#c68cff', 1], [1160, -480, '#ff7aa8', 1.3], [900, -900, '#c68cff', 1.1]]
        .flatMap(([x, z, color, size]) => branch(x, z, color, size)),
      ...[[-140, -520], [700, -560], [1420, -700]].map(([x, z]) => ball([x, 0, z], [70, 52, 60], '#ff9f43')), // brain coral
      ...[[220, -380, 220], [560, -820, 300], [1060, -360, 240], [1300, -1000, 320]].map(([x, z, h]) => weed(x, z, h)),
      ...Array.from({ length: 16 }, (_, i) => ball([jitter(i, 10) * 2400 - 560, 120 + jitter(i, 11) * 500, -300 - jitter(i, 12) * 900], 6 + jitter(i, 13) * 8, '#bff4ff', glow)), // bubbles
    ];
  }

  const stage = (s) => Object.freeze(s);
  AR.STAGES_3D = Object.freeze({
    farm: stage({ sky: [[0, '#3b2a6b'], [0.55, '#e86a4a'], [1, '#ffc56b']], fog: '#e89a6a', floor: { top: '#a5673a', side: '#5c3519' },
      light: { sky: '#ffd9b0', ground: '#5a2f3a', sun: '#fff0c8' }, props: farm }),
    beach: stage({ sky: [[0, '#2f8fe0'], [0.6, '#7cc8ff'], [1, '#d8f1ff']], fog: '#bfe6ff', floor: { top: '#f3d796', side: '#d4a55e' },
      light: { sky: '#e6f6ff', ground: '#c9a46a', sun: '#ffffff' }, props: beach }),
    snow: stage({ sky: [[0, '#5d7fb8'], [0.6, '#b8d3f0'], [1, '#eaf4ff']], fog: '#dce9f8', floor: { top: '#f4f8ff', side: '#c4d3ea' },
      light: { sky: '#eef5ff', ground: '#8ea3c4', sun: '#fffbea' }, props: snow }),
    temple: stage({ sky: [[0, '#0b0d2e'], [0.6, '#2a1850'], [1, '#5a2a5e']], fog: '#3a2050', floor: { top: '#7a6a7c', side: '#3b2e40' },
      light: { sky: '#b8a8ff', ground: '#3a1a2a', sun: '#ffe2b0' }, props: temple }),
    reef: stage({ sky: [[0, '#4fd0e8'], [0.5, '#1b8fbf'], [1, '#0d5a8a']], fog: '#1b7fae', floor: { top: '#e8d49a', side: '#b39558' },
      light: { sky: '#bff4ff', ground: '#0d5a8a', sun: '#e6fbff' }, props: reef }),
  });
})(window.AR = window.AR || {});
