// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The stages (each in js/world/stages/) and choosing one. Stages only change
// the look: the floor and the arena's size are the same everywhere, so every
// fight plays the same on any stage.
(function (AR) {
  'use strict';

  AR.STAGE_IDS = Object.freeze(AR.STAGES.map((s) => s.id));
  AR.BOSS_STAGE = 'temple'; // the Arcade boss fight

  // The title screen's Stage setting: Random, or one stage.
  AR.STAGE_CHOICES = Object.freeze(['random', ...AR.STAGE_IDS]);

  // Unknown ids fall back to the first stage (the farm).
  AR.stageById = (id) => AR.STAGES.find((s) => s.id === id) || AR.STAGES[0];

  AR.stageChoiceName = (choice) => (choice === 'random' ? 'Random' : AR.stageById(choice).name);

  // The stage for a fight. Random uses its own dice (Math.random by default),
  // never the CPU's or an online match's, since the look doesn't need to match.
  AR.pickStage = (choice, rand = Math.random) =>
    (choice === 'random' ? AR.STAGE_IDS[Math.floor(rand() * AR.STAGE_IDS.length)] : AR.stageById(choice).id);
})(window.AR = window.AR || {});
