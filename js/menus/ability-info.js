// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Which ability's details are open on each select-screen card (or none).
// Shared by the local and online select screens.
//   next(n)   - the special 1 key: step through player n's abilities, then close
//   tap(x, y) - tap an ability line to open/close it, or the open panel to close
//   refresh() - once per frame: close details when a card shows a different fighter
(function (AR) {
  'use strict';

  // pickers: both players' pickers. emit(type): reports a sound event.
  AR.createAbilityInfo = function (pickers, emit) {
    const open = [null, null]; // per player: the ability row whose details are open
    const shown = pickers.map((p) => JSON.stringify(p.preview())); // what each card shows

    // The ability rows on player n's card (none while "?" is showing).
    function rows(n) {
      const { base, extra } = pickers[n].preview();
      if (base === 'random' || extra === 'random') return [];
      return AR.describeFighter(AR.fuse(base, extra).kit);
    }

    return {
      open,

      next(n) {
        const next = open[n] === null ? 0 : open[n] + 1;
        open[n] = next < rows(n).length ? next : null;
        emit('menuMove');
      },

      // Returns true when the tap was about ability details.
      tap(x, y) {
        const row = AR.selectInfoAt(x, y);
        if (row) {
          open[row.player] = open[row.player] === row.row || row.row >= rows(row.player).length ? null : row.row;
          emit('menuMove');
          return true;
        }
        const card = AR.selectCardAt(x, y);
        if (card >= 0 && open[card] !== null) {
          open[card] = null;
          return true;
        }
        return false;
      },

      refresh() {
        pickers.forEach((p, n) => {
          const id = JSON.stringify(p.preview());
          if (id !== shown[n]) open[n] = null;
          shown[n] = id;
        });
      },
    };
  };
})(window.AR = window.AR || {});
