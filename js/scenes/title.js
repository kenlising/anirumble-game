// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Title screen: the logo, two showcase fusions that change every few seconds,
// and the menu as buttons (js/menus/options.js): the kinds of play first, then
// that kind's modes and settings, with a line saying what the picked button does.
// The background shows the chosen stage (or the last one seen, for Random).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y } = AR.config;
  const D = AR.draw;
  const SWAP_FRAMES = 180;
  const SELECTED = '#5ad8ff';
  const SOFT = '#f6d9a0';
  const FILL = { on: 'rgba(90, 216, 255, 0.4)', off: 'rgba(43, 15, 21, 0.78)', back: 'rgba(43, 15, 21, 0.55)' };
  const ABOUT_Y = 600;
  const SHOWCASE = [
    [{ base: 'pig', extra: 'chicken' }, { base: 'lion', extra: 'shark' }],
    [{ base: 'turtle', extra: 'porcupine' }, { base: 'frog', extra: 'snake' }],
    [{ base: 'chicken', extra: 'lion' }, { base: 'shark', extra: 'frog' }],
    [{ base: 'snake', extra: 'turtle' }, { base: 'porcupine', extra: 'pig' }],
  ];

  // The screen each mode starts on.
  const STARTS = { cpu: 'select', rumble3d: 'select', firstPerson: 'select', thirdPerson: 'select', arcade: 'select', training: 'select', online: 'online', dex: 'dex' };

  AR.SCENES.title = function (director) {
    const { settings } = director.env;
    const showcase = AR.createShowcase();
    const menu = AR.createOptionsMenu(settings);
    const progress = AR.progressFor(director.env);
    let frame = 0;
    const preview = () => { if (settings.stage && settings.stage !== 'random') director.env.arena.use(settings.stage); };
    preview();
    const start = (mode) => {
      if (mode === 'tutorial') director.go('fight', { picks: AR.TUTORIAL_PICKS, tutorial: true });
      else director.go(STARTS[mode]);
    };
    // What a button press did: a sound, and maybe a new screen.
    function act(result) {
      if (!result) return;
      if (result.start) { director.emit('menuPick'); start(result.start); return; }
      director.emit({ open: 'menuPick', back: 'menuBack', change: 'menuMove', move: 'menuMove' }[result]);
      preview();
    }
    const goBack = () => act(menu.back() ? 'back' : null);
    const touch = () => director.env.touch?.active;

    function drawButton(ctx, b, on) {
      const text = AR.titleButtonText(b, settings, `${progress.found()}/${progress.total()} found`);
      D.panel(ctx, b.x, b.y, b.w, b.h, on ? FILL.on : b.kind === 'back' ? FILL.back : FILL.off);
      if (on) { // a bright ring round the picked button
        ctx.beginPath();
        ctx.roundRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 18);
        ctx.strokeStyle = SELECTED;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      const cx = b.x + b.w / 2;
      if (typeof text === 'string') return D.text(ctx, text, cx, b.y + b.h / 2 + 8, { size: 22, fill: on ? SELECTED : undefined });
      const big = b.h > 85;
      const narrow = b.w < 250; // three across: a smaller name, so FIRST PERSON fits
      D.text(ctx, text.label, cx, b.y + (big ? 42 : 36), { size: big ? 32 : narrow ? 23 : 28, fill: on ? SELECTED : undefined });
      D.text(ctx, text.sub, cx, b.y + (big ? 72 : 62), { size: 17, fill: SOFT });
    }

    return {
      menu,
      tap(x, y) { act(menu.tap(x, y)); },
      // Esc goes back a page (on touch screens the page's own BACK button does).
      get escape() { return menu.page === 'main' || touch() ? undefined : goBack; },
      update(inputs) {
        frame++;
        showcase.tick();
        for (const { pressed } of inputs) {
          const result = menu.handle(pressed);
          act(result);
          if (result?.start) return;
        }
        preview();
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        D.cover(ctx, 'rgba(43, 15, 21, 0.45)');

        const pair = SHOWCASE[Math.floor(frame / SWAP_FRAMES) % SHOWCASE.length];
        pair.forEach((pick, n) => {
          const x = n ? W - 230 : 230;
          const f = showcase.draw(ctx, pick, x, GROUND_Y, { scale: 1.3, facing: n ? -1 : 1 });
          D.text(ctx, f.name, x, GROUND_Y + 50, { size: 26 });
        });

        const page = AR.TITLE_PAGES[menu.page];
        D.text(ctx, 'AniRumble', W / 2, 190, { size: 120 });
        if (page.title) D.text(ctx, page.title, W / 2, 284, { size: 30, fill: SELECTED });
        else D.text(ctx, 'Fuse two animals. Rumble!', W / 2, 250, { size: 30, fill: SELECTED });

        menu.buttons().forEach((b, i) => drawButton(ctx, b, i === menu.focus));
        D.text(ctx, menu.focused().about, W / 2, ABOUT_Y, { size: 20 });
        const back = menu.page === 'main' ? '' : `    ${AR.keyLabel('heavy')} or Esc: back`;
        const hint = touch() ? 'Tap a button' : `Arrows: move    ${AR.keyLabel('light')}: choose${back}`;
        D.text(ctx, hint, W / 2, ABOUT_Y + 30, { size: 16, fill: SOFT });
        D.text(ctx, 'Free to play. No ads, no accounts, nothing collected.', W / 2, H - 34, { size: 15, fill: SOFT });
        D.text(ctx, AR.COPYRIGHT, W / 2, H - 12, { size: 13, fill: '#c9b8a8' });
      },
    };
  };
})(window.AR = window.AR || {});
