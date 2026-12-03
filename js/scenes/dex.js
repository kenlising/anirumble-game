// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fusion Dex screen: browse every fusion and see which ones you have found
// (js/ui/dex-view.js draws it). The grid shows one animal group down the side
// (body animals) and one across the top (fusion animals); the tabs, or the
// special 1 / special 2 keys, change them. Directions move around the grid,
// wrapping at the edges; kick, Esc or BACK goes back to the title. Tap a cell to select it.
(function (AR) {
  'use strict';

  const groupCount = () => AR.ANIMAL_GROUPS.length;
  const size = (g) => AR.ANIMAL_GROUPS[g].animals.length;

  AR.SCENES.dex = function (director) {
    const progress = AR.progressFor(director.env);
    const view = AR.createDexView();
    // rows: the body group and row; cols: the fusion group and column.
    const at = { rows: 0, row: 0, cols: 0, col: 0 };

    function move(dx, dy) {
      at.row = (at.row + dy + size(at.rows)) % size(at.rows);
      at.col = (at.col + dx + size(at.cols)) % size(at.cols);
      director.emit('menuMove');
    }

    // Show another group down the side ('rows') or across the top ('cols').
    function showGroup(side, g) {
      at[side] = ((g % groupCount()) + groupCount()) % groupCount();
      if (side === 'rows') at.row = Math.min(at.row, size(at.rows) - 1);
      else at.col = Math.min(at.col, size(at.cols) - 1);
      director.emit('menuMove');
    }

    function back() {
      director.emit('menuBack');
      director.go('title');
    }

    return {
      // Where the cursor is, and the fusion it is on.
      get at() { return { ...at }; },
      selected: () => view.fusionAt(at),
      update(inputs) {
        view.tick();
        const p = inputs[0].pressed;
        if (p.heavy) return back();
        if (p.special1) showGroup('rows', at.rows + 1);
        if (p.special2) showGroup('cols', at.cols + 1);
        const dx = (p.right ? 1 : 0) - (p.left ? 1 : 0);
        const dy = (p.down ? 1 : 0) - (p.up ? 1 : 0);
        if (dx || dy) move(dx, dy);
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        AR.draw.cover(ctx, 'rgba(43, 15, 21, 0.6)');
        view.draw(ctx, at, progress, { touch: Boolean(director.env.touch?.active) });
      },
      tap(x, y) {
        if (AR.dexBackAt(x, y)) return back();
        const tab = AR.dexTabAt(x, y);
        if (tab) return tab.group === at[tab.side] ? undefined : showGroup(tab.side, tab.group);
        const cell = AR.dexCellAt(x, y, at);
        if (cell && (cell.row !== at.row || cell.col !== at.col)) {
          Object.assign(at, cell);
          director.emit('menuMove');
        }
      },
      escape: back,
    };
  };
})(window.AR = window.AR || {});
