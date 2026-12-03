// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One player's choices on the select screen. Steps:
//   base  - choosing the body animal
//   extra - choosing the animal to fuse in (the same animal again = Purebred)
//   ready - locked in
// Selecting (moving the cursor) only previews; confirming locks the choice in.
// Keyboard: directions select, punch confirms, kick goes back.
// Touch: tap a tile to select it, tap it again (or CONFIRM) to confirm.
// The last tile is "?": confirming it picks an animal at random.
(function (AR) {
  'use strict';

  const COLS = 3;
  AR.PICKER_COLS = COLS;
  AR.RANDOM_TILE = AR.ROSTER.length;      // the "?" tile comes after the animals
  AR.PICKER_TILES = AR.ROSTER.length + 1;

  const idAt = (i) => (i === AR.RANDOM_TILE ? 'random' : AR.ROSTER[i].id);
  const indexOf = (id) => AR.ROSTER.findIndex((a) => a.id === id);

  AR.createPicker = function ({ start = null, rand = Math.random } = {}) {
    const rows = Math.ceil(AR.PICKER_TILES / COLS);
    const p = { step: 'base', cursor: Math.max(0, indexOf(start)), base: null, extra: null };
    let lastTapped = -1; // touch: the tile tapped last (a second tap on it confirms)

    const randomAnimal = () => AR.ROSTER[Math.floor(rand() * AR.ROSTER.length)].id;
    const chosen = () => (p.cursor === AR.RANDOM_TILE ? randomAnimal() : idAt(p.cursor));

    function move(dx, dy) {
      const col = ((p.cursor % COLS) + dx + COLS) % COLS;
      const row = (Math.floor(p.cursor / COLS) + dy + rows) % rows;
      p.cursor = Math.min(row * COLS + col, AR.PICKER_TILES - 1);
    }

    function confirm() {
      lastTapped = -1;
      if (p.step === 'base') {
        p.base = chosen();
        p.step = 'extra';
      } else if (p.step === 'extra') {
        const id = chosen();
        p.extra = id === p.base ? null : id;
        p.step = 'ready';
      }
    }

    // Returns 'back' when the player backs out of the screen entirely.
    p.handle = function (pressed) {
      if (Object.values(pressed).some(Boolean)) lastTapped = -1;
      if (p.step !== 'ready') {
        if (pressed.left) move(-1, 0);
        if (pressed.right) move(1, 0);
        if (pressed.up) move(0, -1);
        if (pressed.down) move(0, 1);
      }
      if (pressed.light) confirm();
      else if (pressed.heavy) {
        if (p.step === 'base') return 'back';
        if (p.step === 'ready') p.step = 'extra';
        else {
          p.cursor = indexOf(p.base);
          p.base = null;
          p.step = 'base';
        }
      }
      return null;
    };

    p.confirm = confirm;

    // Touch: the first tap on a tile selects it, a second tap confirms it.
    // (A tile that is only highlighted, like the starting one, needs two taps.)
    p.tapTile = function (i) {
      if (p.step === 'ready') return;
      if (lastTapped === i) return confirm();
      p.cursor = i;
      lastTapped = i;
    };

    // The fighter to show right now: what is chosen plus what is selected.
    // Either id can be 'random' while the "?" tile is selected.
    p.preview = () => {
      if (p.step === 'base') return { base: idAt(p.cursor), extra: null };
      if (p.step === 'extra') return { base: p.base, extra: idAt(p.cursor) };
      return { base: p.base, extra: p.extra };
    };

    return p;
  };
})(window.AR = window.AR || {});
