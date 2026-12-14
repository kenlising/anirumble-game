// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// CPU difficulty levels: pure data, tuned by playtesting.
//   reaction - frames before the CPU "sees" what you do (lower = sharper)
//   think    - frames between decisions (lower = busier)
//   block    - chance to block an attack it sees coming
//   attack   - chance to swing when you are in reach
//   special  - chance to use a ready special or ultimate when it would hit
//   jump     - chance to jump in while approaching
//   retreat  - chance to back off instead of pressing forward
//   dash     - chance to dash in (tap twice) when far away
//   highGround - chance (per match) that it likes standing up on platforms
//   sidestep - walking round in 3D: chance to step aside from a shot coming at it
//   circle   - walking round in 3D: chance each frame to start circling round the foe
//   combo    - chance to chain a kick after its punch lands, or a special after a kick
//   wake     - knocked down: chance to get up quickly or roll away
//   finish   - having won the match by a knockout: chance to do its finisher
(function (AR) {
  'use strict';

  AR.CPU_LEVELS = Object.freeze({
    easy: Object.freeze({ name: 'Easy', reaction: 26, think: 18, block: 0.15, attack: 0.45, special: 0.15, jump: 0.04, retreat: 0.25, dash: 0.03, highGround: 0, sidestep: 0.1, circle: 0, combo: 0.15, wake: 0.1, finish: 0.5 }),
    normal: Object.freeze({ name: 'Normal', reaction: 14, think: 10, block: 0.45, attack: 0.7, special: 0.35, jump: 0.06, retreat: 0.1, dash: 0.1, highGround: 0.35, sidestep: 0.35, circle: 0.004, combo: 0.5, wake: 0.4, finish: 0.85 }),
    hard: Object.freeze({ name: 'Hard', reaction: 6, think: 5, block: 0.8, attack: 0.9, special: 0.6, jump: 0.08, retreat: 0.05, dash: 0.2, highGround: 0.6, sidestep: 0.65, circle: 0.008, combo: 0.8, wake: 0.7, finish: 1 }),
  });

  AR.CPU_LEVEL_IDS = Object.freeze(Object.keys(AR.CPU_LEVELS));
})(window.AR = window.AR || {});
