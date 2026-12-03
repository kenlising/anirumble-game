// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Picks the CPU's animals on the select screen: once player 1 is ready, the
// cursor spins like a roulette, then stops on a body animal and a fusion.
// (It can land on "?", which then picks at random, just as for a player.)
// It spins across every group of animals, not just the one showing.
(function (AR) {
  'use strict';

  const SPIN_FRAMES = 30; // per pick
  const HOP_EVERY = 4;    // how often the roulette cursor jumps

  AR.createCpuPicker = function (picker, rand = Math.random) {
    let frames = 0;
    return {
      update(go) {
        if (!go || picker.step === 'ready') return;
        frames++;
        if (frames % HOP_EVERY === 0) {
          picker.group = Math.floor(rand() * AR.ANIMAL_GROUPS.length);
          picker.cursor = Math.floor(rand() * AR.groupTiles(picker.group));
        }
        if (frames % SPIN_FRAMES === 0) picker.confirm();
      },
    };
  };
})(window.AR = window.AR || {});
