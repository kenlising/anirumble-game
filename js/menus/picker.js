// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One player's choices on the select screen. Steps:
//   base  - choosing the body animal
//   extra - choosing the animal to fuse in (the same animal again = Purebred)
//   ready - locked in
// The animals are one long list in sections, one per group (js/animals/groups.js):
// `group` is the section the cursor is in, `cursor` the tile within it.
// Selecting (moving the cursor) only previews; confirming locks the choice in.
// Keyboard: directions select (up and down carry on into the next or previous
// section), punch confirms, kick goes back. Touch: tap a tile to select it, tap
// it again (or CONFIRM) to confirm.
// Each section's last tile is "?": confirming it picks an animal from that section at random.
(function (AR) {
  'use strict';

  const COLS = 4;
  AR.PICKER_COLS = COLS;
  const groups = () => AR.ANIMAL_GROUPS;

  // How many tiles a group has (its animals, then "?"), and which is "?".
  AR.groupTiles = (g) => groups()[g].animals.length + 1;
  AR.isRandomTile = (g, i) => i === groups()[g].animals.length;
  AR.MAX_PICKER_TILES = Math.max(...AR.ANIMAL_GROUPS.map((g) => g.animals.length + 1));

  const idAt = (g, i) => (AR.isRandomTile(g, i) ? 'random' : groups()[g].animals[i]);

  AR.createPicker = function ({ start = null, rand = Math.random } = {}) {
    const g0 = AR.groupOf(start);
    const p = { step: 'base', group: g0, cursor: Math.max(0, groups()[g0].animals.indexOf(start)), base: null, extra: null };
    let lastTapped = null; // touch: the tile tapped last, as 'group:index' (a second tap on it confirms)

    const tiles = () => AR.groupTiles(p.group);
    const randomAnimal = () => {
      const list = groups()[p.group].animals;
      return list[Math.floor(rand() * list.length)];
    };
    const chosen = () => (AR.isRandomTile(p.group, p.cursor) ? randomAnimal() : idAt(p.group, p.cursor));

    const count = groups().length;
    const wrap = (g) => ((g % count) + count) % count;
    const rowsOf = (g) => Math.ceil(AR.groupTiles(g) / COLS);

    // Left / right: along the list, wrapping from the very end to the start.
    function step(dx) {
      p.cursor += dx;
      if (p.cursor >= tiles()) { p.group = wrap(p.group + 1); p.cursor = 0; }
      if (p.cursor < 0) { p.group = wrap(p.group - 1); p.cursor = tiles() - 1; }
    }

    // Up / down: a row at a time, keeping the column, into the next section at its edge.
    function climb(dy) {
      const col = p.cursor % COLS;
      let row = Math.floor(p.cursor / COLS) + dy;
      if (row >= rowsOf(p.group)) { p.group = wrap(p.group + 1); row = 0; }
      if (row < 0) { p.group = wrap(p.group - 1); row = rowsOf(p.group) - 1; }
      p.cursor = Math.min(row * COLS + col, tiles() - 1);
    }

    // Jump to a section (keeping the same spot where it can).
    p.showGroup = function (g) {
      if (p.step === 'ready') return;
      p.group = wrap(g);
      p.cursor = Math.min(p.cursor, tiles() - 1);
      lastTapped = null;
    };

    // Point the cursor at an animal, switching group if this one doesn't have it.
    function pointAt(id) {
      if (!groups()[p.group].animals.includes(id)) p.group = AR.groupOf(id);
      p.cursor = groups()[p.group].animals.indexOf(id);
    }

    function confirm() {
      lastTapped = null;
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
      if (Object.values(pressed).some(Boolean)) lastTapped = null;
      if (p.step !== 'ready') {
        if (pressed.left) step(-1);
        if (pressed.right) step(1);
        if (pressed.up) climb(-1);
        if (pressed.down) climb(1);
      }
      if (pressed.light) confirm();
      else if (pressed.heavy) {
        if (p.step === 'base') return 'back';
        if (p.step === 'ready') p.step = 'extra';
        else {
          pointAt(p.base);
          p.base = null;
          p.step = 'base';
        }
      }
      return null;
    };

    p.confirm = confirm;

    // Touch: the first tap on a tile (index i of section g) selects it, a
    // second tap confirms it. (A tile that is only highlighted, like the
    // starting one, needs two taps.)
    p.tapTile = function (i, g = p.group) {
      if (p.step === 'ready' || !Number.isInteger(g) || g < 0 || g >= count) return;
      if (!Number.isInteger(i) || i < 0 || i >= AR.groupTiles(g)) return;
      const key = `${g}:${i}`;
      if (lastTapped === key) return confirm();
      p.group = g;
      p.cursor = i;
      lastTapped = key;
    };

    // The animal (or 'random') under the cursor.
    p.selected = () => idAt(p.group, p.cursor);

    // The fighter to show right now: what is chosen plus what is selected.
    // Either id can be 'random' while the "?" tile is selected.
    p.preview = () => {
      if (p.step === 'base') return { base: p.selected(), extra: null };
      if (p.step === 'extra') return { base: p.base, extra: p.selected() };
      return { base: p.base, extra: p.extra };
    };

    return p;
  };
})(window.AR = window.AR || {});
