// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Loose body parts that move as if they had weight: tails sway and swing out
// behind a run, ears flop on landing and twitch now and then, whiskers and
// manes shake when hit, trunks swing, antennae bob. Each kind of part is a
// little spring, pushed by how the fighter speeds up, jumps, lands and gets
// hit, and pulled back to a gentle idle sway. Only for show: the fight never
// reads it. 2D (js/animals/draw-animal.js) and 3D (js/render3d/rig-3d.js)
// both draw from the same springs.
//   AR.sway(f) -> { tail: { z, y }, ear: { z, x }, whisker, hair, trunk, antenna: { z, x }, fin }
// Angles in radians, as seen with the animal facing right: z turns it
// anticlockwise in the picture (a tail behind lifts with a negative z, an ear
// on top tips back with a positive z); y swings it towards the camera and
// away (3D only); x tips paired parts outwards (3D only).
// The springs step once per fight frame (f.age), however often it is drawn.
(function (AR) {
  'use strict';

  // Each spring: how stiff, how much it rocks on (damping: share of speed kept each frame).
  const SPRINGS = Object.freeze({
    tailZ: { k: 0.05, keep: 0.86 }, tailY: { k: 0.04, keep: 0.9 },
    earZ: { k: 0.12, keep: 0.8 }, earX: { k: 0.1, keep: 0.82 },
    whisker: { k: 0.25, keep: 0.82 }, hair: { k: 0.08, keep: 0.84 },
    trunk: { k: 0.05, keep: 0.9 }, antennaZ: { k: 0.09, keep: 0.93 }, antennaX: { k: 0.07, keep: 0.93 },
    fin: { k: 0.08, keep: 0.88 },
  });
  const MAX_ANGLE = 0.9;   // no part swings further than this
  const MAX_STEPS = 8;     // catching up after a pause: at most this many frames at once
  const TWITCH_EVERY = 150; // ears twitch about this often (frames)

  const states = new WeakMap(); // fighter -> its springs

  function fresh(f) {
    const springs = Object.fromEntries(Object.keys(SPRINGS).map((n) => [n, { a: 0, v: 0 }]));
    return { springs, age: f.age, vx: f.vx || 0, vy: f.vy || 0, grounded: f.grounded, state: f.state };
  }

  // What each spring is pulled towards this frame (idle sway), and how hard it is pushed (motion).
  function step(s, f) {
    const t = f.age;
    const facing = f.facing || 1;
    const ax = ((f.vx || 0) - s.vx) * facing; // speeding up forwards (+) or backwards
    const landed = f.grounded && !s.grounded;
    const ay = landed ? 0 : (f.vy || 0) - s.vy; // y down: + is falling faster (landing is its own push)
    const impact = landed ? Math.min(1.5, 0.4 + Math.abs(s.vy) / 12) : 0; // how hard it landed
    const speed = Math.abs(f.vx || 0);
    const hit = (f.state === 'hitstun' || f.state === 'blockstun') && s.state !== f.state;
    const ko = f.state === 'ko';
    const rise = (f.vy || 0) < 0 && !f.grounded;
    const twitch = t % TWITCH_EVERY < 6 ? 0.25 : 0;
    const shake = hit ? 1 : 0;
    const goal = {
      tailZ: (ko ? 0.5 : -0.08 - speed * 0.05) + Math.sin(t * 0.05) * 0.06 + (rise ? 0.25 : 0),
      tailY: Math.sin(t * 0.07) * 0.3,
      earZ: (ko ? 0.4 : 0) + speed * 0.03 + Math.sin(t * 0.09) * 0.03,
      earX: twitch,
      whisker: Math.sin(t * 0.31) * 0.04,
      hair: speed * 0.04 + Math.sin(t * 0.06) * 0.03,
      trunk: Math.sin(t * 0.06) * 0.18,
      antennaZ: Math.sin(t * 0.11) * 0.08,
      antennaX: Math.sin(t * 0.07 + 1) * 0.1,
      fin: Math.sin(t * 0.08) * 0.12,
    };
    const push = {
      tailZ: ax * 0.05 - ay * 0.03 - 0.25 * impact + shake * 0.3,
      tailY: ax * 0.04 + shake * 0.2,
      earZ: ax * 0.05 + ay * 0.02 + 0.3 * impact + shake * 0.25,
      earX: 0.2 * impact + shake * 0.15,
      whisker: ax * 0.05 + 0.15 * impact + shake * 0.35,
      hair: ax * 0.05 + ay * 0.015 + 0.2 * impact + shake * 0.25,
      trunk: ax * 0.06 + ay * 0.02 + shake * 0.3,
      antennaZ: ax * 0.06 + ay * 0.03 + 0.35 * impact + shake * 0.3,
      antennaX: shake * 0.2,
      fin: ax * 0.03 + shake * 0.2,
    };
    for (const [name, { k, keep }] of Object.entries(SPRINGS)) {
      const sp = s.springs[name];
      sp.v = (sp.v + (goal[name] - sp.a) * k + push[name]) * keep;
      sp.a = AR.math.clamp(sp.a + sp.v, -MAX_ANGLE, MAX_ANGLE);
    }
    Object.assign(s, { vx: f.vx || 0, vy: f.vy || 0, grounded: f.grounded, state: f.state });
  }

  AR.SWAY_KINDS = Object.freeze(['tail', 'ear', 'whisker', 'hair', 'trunk', 'antenna', 'fin']);

  // In 2D, which parts sway, on which spring, turning about which point (the
  // 2D drawings' coordinates: facing right, feet at 0, y down), and how much
  // (gain: a share of the spring's swing; big or heavy parts move less).
  const sw = (kind, root, gain = 1) => Object.freeze({ kind, root: Object.freeze(root), gain });
  AR.PART_SWAY_2D = Object.freeze({
    // Tails, from the rump.
    curlyTail: sw('tail', [-30, -62]), tailFeathers: sw('tail', [-30, -80], 0.7), lionTail: sw('tail', [-28, -50]),
    turtleTail: sw('tail', [-28, -40]), sharkTail: sw('tail', [-28, -52], 0.7), elephantTail: sw('tail', [-30, -56]),
    flamingoTail: sw('tail', [-30, -78], 0.7), ratTail: sw('tail', [-30, -44]), tuftTail: sw('tail', [-30, -52]),
    tigerTail: sw('tail', [-28, -50]), puffTail: sw('tail', [-26, -50], 0.5), horseTail: sw('tail', [-30, -64], 0.8),
    goatTail: sw('tail', [-28, -80]), monkeyTail: sw('tail', [-30, -48]), waggyTail: sw('tail', [-30, -60], 0.6),
    parrotTail: sw('tail', [-30, -60], 0.7), unicornTail: sw('tail', [-30, -64], 0.8), wolfTail: sw('tail', [-30, -70], 0.8),
    stingerTail: sw('tail', [-30, -60], 0.35), dolphinTail: sw('tail', [-28, -60], 0.8), fishTail: sw('tail', [-28, -72], 0.8),
    // Ears, from where they meet the head.
    pigEars: sw('ear', [4, -152]), catEars: sw('ear', [0, -150], 0.6), roundEars: sw('ear', [0, -152], 0.7),
    longEars: sw('ear', [12, -156]), floppyEars: sw('ear', [-8, -150]), wolfEars: sw('ear', [0, -146], 0.7),
    elephantEars: sw('ear', [-6, -126], 0.6), monkeyEars: sw('ear', [-14, -130], 0.5),
    // Hair: manes, combs, crests, beards and wattles.
    mane: sw('hair', [6, -128], 0.4), horseMane: sw('hair', [-12, -148], 0.6), unicornMane: sw('hair', [-12, -148], 0.6),
    comb: sw('hair', [12, -156]), crest: sw('hair', [2, -160]), goatBeard: sw('hair', [30, -108]), wattle: sw('hair', [35, -112]),
    // Whiskers, trunks, eye stalks and fins.
    whiskers: sw('whisker', [42, -122]), dragonWhiskers: sw('whisker', [36, -122]),
    dragonMane: sw('hair', [-10, -128], 0.5), dragonTail: sw('tail', [-24, -44], 0.6),
    trunk: sw('trunk', [32, -124]), eyeStalks: sw('antenna', [20, -150]),
    dorsalFin: sw('fin', [-20, -100]), dolphinFin: sw('fin', [-22, -100]), fishFin: sw('fin', [-22, -100]),
  });

  AR.sway = function (f) {
    let s = states.get(f);
    if (!s || f.age < s.age) { s = fresh(f); states.set(f, s); } // new, or a new round
    for (let n = 0; s.age < f.age && n < MAX_STEPS; n++) { s.age++; step(s, f); }
    s.age = f.age;
    const a = (n) => s.springs[n].a;
    return {
      tail: { z: a('tailZ'), y: a('tailY') },
      ear: { z: a('earZ'), x: a('earX') },
      whisker: { z: a('whisker') },
      hair: { z: a('hair') },
      trunk: { z: a('trunk') },
      antenna: { z: a('antennaZ'), x: a('antennaX') },
      fin: { z: a('fin') },
    };
  };
})(window.AR = window.AR || {});
