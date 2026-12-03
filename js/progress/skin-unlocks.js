// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// How colour skins are earned, from the Fusion Dex progress (js/progress/progress.js),
// for each animal as the BODY of a fusion:
//   Classic - always
//   Shadow  - win a match with it
//   Frost   - win with 5 different fusions on it
//   Golden  - clear Arcade mode with it
// Nothing extra is saved: unlocks follow from the Dex, so they can't get out of step.
(function (AR) {
  'use strict';

  const FROST_FUSIONS = 5;

  // Over every fusion with this body: how many have won, and whether any cleared Arcade.
  function record(progress, id) {
    const keys = AR.ROSTER.map((a) => AR.fusionOf(id, a.id).key);
    return { won: keys.filter((k) => progress.wins(k) > 0).length, cleared: keys.some((k) => progress.clears(k) > 0) };
  }

  AR.SKIN_RULES = Object.freeze({
    classic: Object.freeze({ hint: 'Always yours', earned: () => true }),
    shadow: Object.freeze({ hint: 'Win a match with it as the body', earned: (r) => r.won >= 1 }),
    frost: Object.freeze({ hint: `Win with ${FROST_FUSIONS} fusions on this body`, earned: (r) => r.won >= FROST_FUSIONS }),
    golden: Object.freeze({ hint: 'Clear Arcade with it as the body', earned: (r) => r.cleared }),
  });

  // The skin ids this animal has unlocked, in order (Classic first).
  AR.unlockedSkins = function (progress, id) {
    if (!AR.animalById(id)) return ['classic'];
    const r = record(progress, id);
    return AR.SKIN_IDS.filter((s) => AR.SKIN_RULES[s].earned(r));
  };

  // A skin to actually use: the one asked for if it's unlocked, else Classic.
  AR.usableSkin = (progress, id, skin) => (AR.unlockedSkins(progress, id).includes(skin) ? skin : 'classic');

  // Runs record() (a win or an Arcade clear) for this body animal. Returns
  // { result: what record() returned, earned: names of skins it unlocked (usually none) }.
  AR.skinsEarnedBy = function (progress, id, record) {
    const before = AR.unlockedSkins(progress, id);
    const result = record();
    const earned = AR.unlockedSkins(progress, id).filter((s) => !before.includes(s)).map((s) => AR.skinById(s).name);
    return { result, earned };
  };
})(window.AR = window.AR || {});
