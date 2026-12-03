// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Combo counting: hits that land while the foe is still reeling from the last
// one (in hitstun) add up into a combo. The HUD shows "3 HITS" and the damage
// on the attacker's side, and keeps it up a moment after the combo ends.
// Only counts: nothing here changes the fight.
(function (AR) {
  'use strict';

  const SHOW_FRAMES = 70; // how long a finished combo stays on screen
  AR.COMBO_SHOW_FRAMES = SHOW_FRAMES;

  const fresh = () => ({ hits: 0, damage: 0, show: 0, live: false });

  // One combo per attacker (index 0 or 1).
  AR.createComboTracker = function () {
    let combos = [fresh(), fresh()];

    return {
      // A hit by attacker i. stunned: the foe was already in hitstun when it
      // landed (so it continues the combo). Returns the combo's hit count.
      hit(i, stunned, damage) {
        const c = combos[i];
        if (!stunned || !c.live) Object.assign(c, fresh());
        c.hits++;
        c.damage += damage;
        c.live = true;
        c.show = SHOW_FRAMES;
        return c.hits;
      },

      // Every frame: a combo ends once its foe recovers; a finished one fades.
      update(fighters) {
        combos.forEach((c, i) => {
          if (c.live && fighters[1 - i].state !== 'hitstun' && fighters[1 - i].state !== 'ko') c.live = false;
          if (!c.live && c.show > 0) c.show--;
        });
      },

      // What to show for attacker i: { hits, damage, live, fade (1 -> 0) }, or
      // null (a single hit isn't a combo).
      shown(i) {
        const c = combos[i];
        if (c.hits < 2 || c.show <= 0) return null;
        return { hits: c.hits, damage: c.damage, live: c.live, fade: c.live ? 1 : c.show / SHOW_FRAMES };
      },

      reset() { combos = [fresh(), fresh()]; },
    };
  };
})(window.AR = window.AR || {});
