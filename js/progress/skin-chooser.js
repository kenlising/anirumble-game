// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Choosing a colour skin on a select screen (vs CPU, Arcade, Training and
// online): for the body animal on show in a picker, only skins this device has
// unlocked (js/progress/skin-unlocks.js) come up. Used by js/scenes/select.js
// and js/scenes/online-select.js.
(function (AR) {
  'use strict';

  // start: the skin asked for last time (kept if the body has it unlocked).
  AR.createSkinChooser = function (progress, picker, start = 'classic') {
    let skin = start || 'classic';

    // The picker's body animal on show, if it's a real one (not "?").
    const body = () => {
      const id = picker.preview().base;
      return AR.animalById(id) ? id : null;
    };
    const now = () => (body() ? AR.usableSkin(progress, body(), skin) : 'classic');

    return {
      now,
      // The next unlocked skin for the body on show. Returns true if it changed.
      next() {
        const id = body();
        if (!id) return false;
        const list = AR.unlockedSkins(progress, id);
        if (list.length < 2) return false;
        skin = list[(list.indexOf(now()) + 1) % list.length];
        return true;
      },
      // What the colour line on the card says (null: no animal on show).
      line() {
        const id = body();
        if (!id) return null;
        return { name: AR.skinById(now()).name, have: AR.unlockedSkins(progress, id).length, total: AR.SKINS.length };
      },
    };
  };
})(window.AR = window.AR || {});
