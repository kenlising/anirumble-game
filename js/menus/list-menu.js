// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// A simple vertical menu (the pause menu): up/down moves, punch chooses, kick
// backs out. Touch: tap a row to choose it.
(function (AR) {
  'use strict';

  // items: [{ id, label }]. handle() and tapRow() return the chosen id,
  // 'back', or null when nothing was chosen yet.
  AR.createListMenu = function (items) {
    const menu = { items, row: 0 };

    menu.handle = function (pressed) {
      if (pressed.light) return items[menu.row].id;
      if (pressed.heavy) return 'back';
      const step = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0);
      menu.row = (menu.row + step + items.length) % items.length;
      return null;
    };

    menu.tapRow = (i) => (i >= 0 && i < items.length ? items[i].id : null);
    return menu;
  };
})(window.AR = window.AR || {});
