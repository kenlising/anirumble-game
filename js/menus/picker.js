// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// One player's choices on the select screen. Steps:
//   base  - choosing the body animal
//   extra - choosing the animal to fuse in (the same animal again = Purebred)
//   ready - locked in
// Animals are shown one group at a time (js/animals/groups.js): `group` is the
// tab showing, `cursor` the tile within it. Selecting (moving the cursor) only
// previews; confirming locks the choice in.
// Keyboard: directions select, punch confirms, kick goes back, special 2 shows
// the next group. Touch: tap a tile to select it, tap it again (or CONFIRM) to
// confirm; tap a tab to show that group.
// Each group's last tile is "?": confirming it picks an animal from that group at random.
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
    let lastTapped = -1; // touch: the tile tapped last (a second tap on it confirms)

    const tiles = () => AR.groupTiles(p.group);
    const randomAnimal = () => {
      const list = groups()[p.group].animals;
      return list[Math.floor(rand() * list.length)];
    };
    const chosen = () => (AR.isRandomTile(p.group, p.cursor) ? randomAnimal() : idAt(p.group, p.cursor));

    function move(dx, dy) {
      const rows = Math.ceil(tiles() / COLS);
      const col = ((p.cursor % COLS) + dx + COLS) % COLS;
      const row = (Math.floor(p.cursor / COLS) + dy + rows) % rows;
      p.cursor = Math.min(row * COLS + col, tiles() - 1);
    }

    // Show another group (tab). The cursor stays on the same spot where it can.
    p.showGroup = function (g) {
      if (p.step === 'ready') return;
      const n = groups().length;
      p.group = ((g % n) + n) % n;
      p.cursor = Math.min(p.cursor, tiles() - 1);
      lastTapped = -1;
    };

    // Point the cursor at an animal, switching group if this one doesn't have it.
    function pointAt(id) {
      if (!groups()[p.group].animals.includes(id)) p.group = AR.groupOf(id);
      p.cursor = groups()[p.group].animals.indexOf(id);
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
        if (pressed.special2) p.showGroup(p.group + 1);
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

    // Touch: the first tap on a tile selects it, a second tap confirms it.
    // (A tile that is only highlighted, like the starting one, needs two taps.)
    p.tapTile = function (i) {
      if (p.step === 'ready' || i < 0 || i >= tiles()) return;
      if (lastTapped === i) return confirm();
      p.cursor = i;
      lastTapped = i;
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
