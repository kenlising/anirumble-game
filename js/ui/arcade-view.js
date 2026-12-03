// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the Arcade screen between fights: your fusion vs the next rival, the
// ladder of six rivals (beaten ones ticked, later ones hidden), and two big
// buttons (they work by tapping too). After the last rival: the results.
(function (AR) {
  'use strict';

  const { WIDTH: W, PLAYER_COLORS } = AR.config;
  const D = AR.draw;
  const DIM = '#c9b8a8';
  const GOLD = '#ffd23c';
  const SLOT = { w: 170, h: 64, gap: 12, y: 482 };
  const BUTTON_Y = 610;

  // The two buttons: [main, other]. Their size and place, for drawing and tapping.
  AR.ARCADE_BUTTONS = Object.freeze({
    go: Object.freeze({ x: W / 2 - 280, y: BUTTON_Y, w: 270, h: 70 }),
    quit: Object.freeze({ x: W / 2 + 10, y: BUTTON_Y, w: 270, h: 70 }),
  });
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  AR.arcadeButtonAt = (x, y) => Object.keys(AR.ARCADE_BUTTONS).find((id) => inside(x, y, AR.ARCADE_BUTTONS[id])) || null;

  const fusionName = (pick) => AR.fuse(pick.base, pick.extra).name;

  function button(ctx, r, label, main) {
    D.panel(ctx, r.x, r.y, r.w, r.h, main ? 'rgba(90, 216, 255, 0.4)' : 'rgba(43, 15, 21, 0.75)');
    D.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 9, { size: 24 });
  }

  // The six rivals in a row.
  function drawLadder(ctx, run) {
    const n = run.rivals.length;
    const left = (W - (n * SLOT.w + (n - 1) * SLOT.gap)) / 2;
    run.rivals.forEach((rival, i) => {
      const x = left + i * (SLOT.w + SLOT.gap);
      const now = i === run.stage;
      D.panel(ctx, x, SLOT.y, SLOT.w, SLOT.h, now ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.75)');
      const cx = x + SLOT.w / 2;
      const label = rival.boss ? 'BOSS' : `FIGHT ${i + 1}`;
      D.text(ctx, label, cx, SLOT.y + 24, { size: 15, fill: rival.boss ? GOLD : DIM });
      const text = i < run.stage ? 'WON' : now ? fusionName(rival) : '?';
      D.text(ctx, text, cx, SLOT.y + 50, { size: text.length > 14 ? 13 : 17, fill: i < run.stage ? '#9be15d' : undefined });
    });
  }

  AR.createArcadeView = function () {
    const showcase = AR.createShowcase();

    function drawFighter(ctx, pick, x, facing, color, title) {
      showcase.draw(ctx, pick, x, 380, { scale: 1.1, facing });
      D.text(ctx, title, x, 120, { size: 22, fill: color });
      D.text(ctx, fusionName(pick), x, 430, { size: 30 });
    }

    function drawResults(ctx, run, { newStar, newSkins, touch }) {
      D.text(ctx, 'ARCADE CLEAR!', W / 2, 90, { size: 64, fill: GOLD });
      showcase.draw(ctx, run.pick, W / 2, 380, { scale: 1.3 });
      D.text(ctx, fusionName(run.pick), W / 2, 432, { size: 34 });
      D.text(ctx, `Time ${AR.formatTime(run.frames)}     Continues ${run.continues}`, W / 2, 485, { size: 28 });
      if (newStar) D.text(ctx, 'NEW: an Arcade star in your Fusion Dex!', W / 2, 535, { size: 24, fill: GOLD });
      if (newSkins.length) D.text(ctx, `NEW COLOUR: ${newSkins.join(', ')}!`, W / 2, 570, { size: 24, fill: GOLD });
      const ok = { ...AR.ARCADE_BUTTONS.go, x: W / 2 - 135 };
      button(ctx, ok, touch ? 'OK' : `OK (${AR.keyLabel('light')})`, true);
    }

    return {
      tick: () => showcase.tick(),
      // run: the Arcade run. newStar: this clear was the fusion's first.
      draw(ctx, run, { newStar = false, newSkins = [], touch = false } = {}) {
        if (run.cleared) return drawResults(ctx, run, { newStar, newSkins, touch });
        const rival = run.rival;
        D.text(ctx, 'ARCADE', W / 2, 60, { size: 48 });
        D.text(ctx, run.lost ? 'DEFEATED!' : rival.boss ? 'FINAL FIGHT' : `FIGHT ${run.stage + 1} OF ${run.rivals.length}`,
          W / 2, 210, { size: 44, fill: run.lost ? '#ff6b5a' : rival.boss ? GOLD : '#5ad8ff' });
        D.text(ctx, 'VS', W / 2, 300, { size: 72 });
        D.text(ctx, `Time ${AR.formatTime(run.frames)}   Continues ${run.continues}`, W / 2, 360, { size: 20, fill: DIM });
        D.text(ctx, `at the ${AR.stageById(rival.stageId).name}`, W / 2, 395, { size: 22, fill: DIM });
        drawFighter(ctx, run.pick, 250, 1, PLAYER_COLORS[0], 'YOU');
        drawFighter(ctx, rival, W - 250, -1, rival.boss ? GOLD : PLAYER_COLORS[1],
          `${rival.boss ? 'BOSS' : 'CPU'} (${AR.CPU_LEVELS[rival.level].name})`);
        drawLadder(ctx, run);
        const key = (action) => (touch ? '' : ` (${AR.keyLabel(action)})`);
        button(ctx, AR.ARCADE_BUTTONS.go, `${run.lost ? 'TRY AGAIN' : 'FIGHT!'}${key('light')}`, true);
        button(ctx, AR.ARCADE_BUTTONS.quit, `GIVE UP${key('heavy')}`, false);
      },
    };
  };
})(window.AR = window.AR || {});
