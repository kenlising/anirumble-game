// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One input format for every source (keyboard, CPU, touch):
//   held.X    - button X is down right now
//   pressed.X - button X went down this step (for jumps, attacks)
(function (AR) {
  'use strict';

  // up and down only aim (and steer menus); jump and block are buttons of their own.
  AR.BUTTONS = Object.freeze(['left', 'right', 'up', 'down', 'light', 'heavy', 'special1', 'special2', 'ultimate', 'jump', 'block']);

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

  // First and third person: the stick (or W / S) walks forward, towards the foe, and back;
  // left and right (A / D) step round the foe (js/render3d/roam-3d.js turns the
  // world for it: the fight itself stays on its line). Forward or back held as a
  // punch or kick starts aims it, high or low, as up and down do side-on.
  // Returns { input: what the fight rules get, strafe: -1 left, 1 right, 0 }.
  AR.roamInput = function (input, facing) {
    const { held, pressed } = input;
    const striking = pressed.light || pressed.heavy;
    const ahead = facing >= 0 ? 'right' : 'left';
    const behind = facing >= 0 ? 'left' : 'right';
    const move = (b) => ({ ...b, [ahead]: Boolean(b.up) && !striking, [behind]: Boolean(b.down) && !striking,
      up: striking && Boolean(b.up), down: striking && Boolean(b.down) });
    return {
      input: { held: move(held), pressed: move(pressed) },
      strafe: (held.right ? 1 : 0) - (held.left ? 1 : 0),
    };
  };

  // binding: a key set (js/input/bindings.js), or a function giving the one in use now.
  AR.keyboardSource = (keyboard, binding) => () => {
    const keys = typeof binding === 'function' ? binding() : binding;
    return Object.fromEntries(AR.BUTTONS.map((b) => [b, keys[b].some(keyboard.isDown)]));
  };

  // One player using several sources at once (keyboard and touch): a button
  // counts as held if any source holds it.
  AR.combineSources = (...sources) => () => {
    const held = {};
    for (const read of sources) for (const [b, on] of Object.entries(read())) if (on) held[b] = true;
    return held;
  };
})(window.AR = window.AR || {});
