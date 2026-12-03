// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the Fusion Dex: a grid of fusions (rows: body animals of one group,
// columns: fusion animals of one group, each picked with a tab) and a panel
// about the selected one. Found fusions (won a match with) show both animals'
// colours, their wins, and a star once they have cleared Arcade. Unfound ones
// are "?", with the recipe as a hint.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const DIM = '#c9b8a8';
  const GOLD = '#ffd23c';
  const SELECTED = '#5ad8ff';
  const MAX = Math.max(...AR.ANIMAL_GROUPS.map((g) => g.animals.length)); // the biggest group
  const CELL = { w: 58, h: 47, gap: 3 };
  const GRID = { x: 1260 - (MAX * CELL.w + (MAX - 1) * CELL.gap), y: 92 };
  const PANEL = { x: 20, y: 20, w: 400, h: 680 };
  AR.DEX_BACK = Object.freeze({ x: 120, y: 615, w: 200, h: 62 });
  // The two sets of tabs: which group the rows show, and which the columns show.
  const TAB_SETS = {
    rows: { label: 'BODY', key: 'special1', x: 540, w: 300 },
    cols: { label: 'FUSION', key: 'special2', x: 960, w: 300 },
  };
  const TAB = { y: 16, h: 34, gap: 6 };

  const groups = () => AR.ANIMAL_GROUPS;
  const tabBox = (side, g) => {
    const set = TAB_SETS[side];
    const w = (set.w - (groups().length - 1) * TAB.gap) / groups().length;
    return { x: set.x + g * (w + TAB.gap), y: TAB.y, w, h: TAB.h };
  };
  const cellRect = (row, col) => ({
    x: GRID.x + col * (CELL.w + CELL.gap), y: GRID.y + row * (CELL.h + CELL.gap), w: CELL.w, h: CELL.h,
  });
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const label = (g, id) => groups()[g].labels[id] || AR.animalById(id).name;

  // The cell at (x, y) for the groups showing ({ rows, cols }): { row, col }, or null.
  AR.dexCellAt = (x, y, { rows, cols }) => {
    for (let row = 0; row < groups()[rows].animals.length; row++) {
      for (let col = 0; col < groups()[cols].animals.length; col++) {
        if (inside(x, y, cellRect(row, col))) return { row, col };
      }
    }
    return null;
  };
  // The tab at (x, y): { side: 'rows' | 'cols', group }, or null.
  AR.dexTabAt = (x, y) => {
    for (const side of Object.keys(TAB_SETS)) {
      const group = groups().findIndex((_, g) => inside(x, y, tabBox(side, g)));
      if (group >= 0) return { side, group };
    }
    return null;
  };
  AR.dexBackAt = (x, y) => inside(x, y, AR.DEX_BACK);

  AR.createDexView = function () {
    const showcase = AR.createShowcase();

    // The fusion under the cursor ({ rows, row, cols, col }).
    const fusionAt = (at) =>
      AR.fusionOf(groups()[at.rows].animals[at.row], groups()[at.cols].animals[at.col]);

    function drawCell(ctx, r, f, progress, selected) {
      const wins = progress.wins(f.key);
      if (wins) {
        ctx.fillStyle = AR.animalById(f.base).colors.body;
        ctx.fillRect(r.x, r.y, r.w / 2, r.h);
        ctx.fillStyle = AR.animalById(f.extra || f.base).colors.body;
        ctx.fillRect(r.x + r.w / 2, r.y, r.w / 2, r.h);
        D.text(ctx, `x${wins}`, r.x + r.w - 4, r.y + r.h - 6, { size: 13, align: 'right' });
        if (progress.clears(f.key)) D.text(ctx, '\u2605', r.x + 11, r.y + 18, { size: 16, fill: GOLD });
      } else {
        ctx.fillStyle = 'rgba(29, 10, 16, 0.85)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        D.text(ctx, '?', r.x + r.w / 2, r.y + r.h / 2 + 8, { size: 22, fill: DIM });
      }
      ctx.lineWidth = selected ? 5 : 2;
      ctx.strokeStyle = selected ? SELECTED : D.OUTLINE;
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    function drawGrid(ctx, at, progress) {
      const bodies = groups()[at.rows].animals;
      const extras = groups()[at.cols].animals;
      extras.forEach((id, col) => {
        const r = cellRect(0, col);
        D.text(ctx, label(at.cols, id), r.x + CELL.w / 2, GRID.y - 10, { size: 11 });
      });
      bodies.forEach((body, row) => {
        const r = cellRect(row, 0);
        D.text(ctx, label(at.rows, body), GRID.x - 8, r.y + CELL.h / 2 + 5, { size: 13, align: 'right' });
        extras.forEach((extra, col) => {
          drawCell(ctx, cellRect(row, col), AR.fusionOf(body, extra), progress, row === at.row && col === at.col);
        });
      });
    }

    function drawTabs(ctx, at, touch) {
      for (const [side, set] of Object.entries(TAB_SETS)) {
        const hint = touch ? '' : ` [${AR.keyLabel(set.key)}]`;
        D.text(ctx, set.label + hint, set.x - 8, TAB.y + 23, { size: 14, fill: DIM, align: 'right' });
        groups().forEach((group, g) => {
          const r = tabBox(side, g);
          const on = g === at[side];
          D.panel(ctx, r.x, r.y, r.w, r.h, on ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.72)');
          D.text(ctx, group.short, r.x + r.w / 2, r.y + 23, { size: 13, fill: on ? undefined : DIM });
        });
      }
    }

    function drawPanel(ctx, f, progress, touch) {
      const cx = PANEL.x + PANEL.w / 2;
      D.panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
      D.text(ctx, 'FUSION DEX', cx, 66, { size: 36 });
      D.text(ctx, `${progress.found()} of ${progress.total()} found`, cx, 102, { size: 20, fill: GOLD });
      const name = (id) => AR.animalById(id).name;
      const recipe = f.extra ? `${name(f.base)} + ${name(f.extra)}` : `${name(f.base)}, Purebred`;
      const wins = progress.wins(f.key);
      if (wins) {
        const fighter = showcase.draw(ctx, f, cx, 400, { scale: 1.1 });
        D.text(ctx, fighter.name, cx, 450, { size: 30 });
        D.text(ctx, recipe, cx, 482, { size: 18, fill: DIM });
        D.text(ctx, `Wins: ${wins}`, cx, 525, { size: 22 });
        const clears = progress.clears(f.key);
        D.text(ctx, clears ? `\u2605 Arcade cleared: ${clears}` : 'Not cleared Arcade yet', cx, 556,
          { size: 20, fill: clears ? GOLD : DIM });
      } else {
        D.text(ctx, '?', cx, 360, { size: 200, fill: DIM });
        D.text(ctx, '???', cx, 450, { size: 30 });
        D.text(ctx, recipe, cx, 482, { size: 18, fill: DIM });
        D.text(ctx, 'Win a match with this', cx, 525, { size: 20 });
        D.text(ctx, 'fusion to discover it.', cx, 553, { size: 20 });
      }
      const b = AR.DEX_BACK;
      D.panel(ctx, b.x, b.y, b.w, b.h, 'rgba(90, 216, 255, 0.35)');
      D.text(ctx, touch ? 'BACK' : `BACK (${AR.keyLabel('heavy')})`, b.x + b.w / 2, b.y + b.h / 2 + 8, { size: 24 });
      D.text(ctx, touch ? 'Tap a fusion or a tab' : 'W A S D or arrows: browse', cx, 598, { size: 17, fill: DIM });
    }

    return {
      tick: () => showcase.tick(),
      fusionAt,
      // at: the groups showing and the selected cell ({ rows, row, cols, col }).
      // progress: js/progress/progress.js.
      draw(ctx, at, progress, { touch = false } = {}) {
        drawTabs(ctx, at, touch);
        drawGrid(ctx, at, progress);
        drawPanel(ctx, fusionAt(at), progress, touch);
      },
    };
  };
})(window.AR = window.AR || {});
