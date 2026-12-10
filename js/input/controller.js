// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One input format for every source (keyboard, CPU, touch):
//   held.X    - button X is down right now
//   pressed.X - button X went down this step (for jumps, attacks)
(function (AR) {
  'use strict';

  AR.BUTTONS = Object.freeze(['left', 'right', 'up', 'down', 'light', 'heavy', 'special1', 'special2', 'ultimate']);

  // "Nobody is pressing anything", used while fighters are frozen (intros, KO).
  AR.NO_INPUT = Object.freeze({ held: Object.freeze({}), pressed: Object.freeze({}) });

  // readHeld() returns { button: true/false } for the current moment.
  AR.createController = function (readHeld) {
    let prev = {};
    return {
      poll() {
        const held = readHeld();
        const pressed = {};
        for (const b of AR.BUTTONS) pressed[b] = Boolean(held[b] && !prev[b]);
        prev = held;
        return { held, pressed };
      },
    };
  };

  // First person: right always walks forward (towards the foe) and left back,
  // whichever way the fighter faces on the fight's line.
  AR.forwardInput = function (input, facing) {
    if (facing >= 0) return input;
    const swap = (b) => ({ ...b, left: b.right, right: b.left });
    return { ...input, held: swap(input.held), pressed: swap(input.pressed) };
  };

  AR.keyboardSource = (keyboard, binding) => () =>
    Object.fromEntries(AR.BUTTONS.map((b) => [b, binding[b].some(keyboard.isDown)]));

  // One player using several sources at once (keyboard and touch): a button
  // counts as held if any source holds it.
  AR.combineSources = (...sources) => () => {
    const held = {};
    for (const read of sources) for (const [b, on] of Object.entries(read())) if (on) held[b] = true;
    return held;
  };
})(window.AR = window.AR || {});
