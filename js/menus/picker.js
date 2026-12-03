// One player's choices on the select screen. Steps:
//   base  - choosing the body animal
//   extra - choosing the animal to fuse in (the same animal again = Purebred)
//   ready - locked in
// Directions move the cursor around the grid, punch chooses, kick goes back.
(function (AR) {
  'use strict';

  const COLS = 4;
  AR.PICKER_COLS = COLS;

  const idAt = (i) => AR.ROSTER[i].id;
  const indexOf = (id) => AR.ROSTER.findIndex((a) => a.id === id);

  AR.createPicker = function ({ start = null } = {}) {
    const count = AR.ROSTER.length;
    const rows = Math.ceil(count / COLS);
    const p = { step: 'base', cursor: Math.max(0, indexOf(start)), base: null, extra: null };

    function move(dx, dy) {
      const col = ((p.cursor % COLS) + dx + COLS) % COLS;
      const row = (Math.floor(p.cursor / COLS) + dy + rows) % rows;
      p.cursor = Math.min(row * COLS + col, count - 1);
    }

    // Returns 'back' when the player backs out of the screen entirely.
    p.handle = function (pressed) {
      if (p.step !== 'ready') {
        if (pressed.left) move(-1, 0);
        if (pressed.right) move(1, 0);
        if (pressed.up) move(0, -1);
        if (pressed.down) move(0, 1);
      }
      if (pressed.light && p.step === 'base') {
        p.base = idAt(p.cursor);
        p.step = 'extra';
      } else if (pressed.light && p.step === 'extra') {
        p.extra = idAt(p.cursor) === p.base ? null : idAt(p.cursor);
        p.step = 'ready';
      } else if (pressed.heavy) {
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

    // Touch: tapping animal i moves the cursor there and chooses it.
    p.choose = function (i) {
      if (p.step === 'ready') return;
      p.cursor = i;
      p.handle({ light: true });
    };

    // The fighter to show right now: what is chosen plus what is hovered.
    p.preview = () => {
      if (p.step === 'base') return { base: idAt(p.cursor), extra: null };
      if (p.step === 'extra') return { base: p.base, extra: idAt(p.cursor) };
      return { base: p.base, extra: p.extra };
    };

    return p;
  };
})(window.AR = window.AR || {});
