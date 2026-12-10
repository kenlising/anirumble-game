// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Title screen: the logo, two showcase fusions that change every few seconds,
// the mode/difficulty/stage menu and "press punch to start". The background
// shows the chosen stage (or the last one seen, for Random).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, GROUND_Y } = AR.config;
  const D = AR.draw;
  const SWAP_FRAMES = 180;
  const SELECTED = '#5ad8ff';
  const ROW_Y = 322;   // first menu row
  const ROW_GAP = 42;
  const SHOWCASE = [
    [{ base: 'pig', extra: 'chicken' }, { base: 'lion', extra: 'shark' }],
    [{ base: 'turtle', extra: 'porcupine' }, { base: 'frog', extra: 'snake' }],
    [{ base: 'chicken', extra: 'lion' }, { base: 'shark', extra: 'frog' }],
    [{ base: 'snake', extra: 'turtle' }, { base: 'porcupine', extra: 'pig' }],
  ];

  // The screen each mode starts on.
  const STARTS = { cpu: 'select', rumble3d: 'select', arcade: 'select', training: 'select', online: 'online', dex: 'dex' };

  function rowText(row, settings, progress) {
    if (row === 'mode' && settings.mode === 'dex') return `FUSION DEX (${progress.found()}/${progress.total()})`;
    if (row === 'mode') return AR.MODES.find((m) => m.id === settings.mode).name;
    if (row === 'sound') return `Sound: ${settings.sound ? 'On' : 'Off'}`;
    if (row === 'stage') return `Stage: ${AR.stageChoiceName(settings.stage ?? 'random')}`;
    return `CPU: ${AR.CPU_LEVELS[settings.level].name}`;
  }

  AR.SCENES.title = function (director) {
    const { settings } = director.env;
    const showcase = AR.createShowcase();
    const menu = AR.createOptionsMenu(settings);
    const progress = AR.progressFor(director.env);
    let frame = 0;
    const preview = () => { if (settings.stage && settings.stage !== 'random') director.env.arena.use(settings.stage); };
    preview();
    const start = () => {
      director.emit('menuPick');
      if (settings.mode === 'tutorial') director.go('fight', { picks: AR.TUTORIAL_PICKS, tutorial: true });
      else director.go(STARTS[settings.mode]);
    };

    return {
      menu,
      // Touch: tap a setting to change it, anywhere else to start.
      tap(x, y) {
        const row = Math.round((y - (ROW_Y - 12)) / ROW_GAP);
        const onRow = Math.abs(x - W / 2) < 300 && Math.abs(y - (ROW_Y - 12 + row * ROW_GAP)) < 24;
        if (!onRow || row < 0 || row >= menu.rows().length) return start();
        menu.tapRow(row);
        preview();
        director.emit('menuMove');
      },
      update(inputs) {
        frame++;
        showcase.tick();
        for (const { pressed } of inputs) {
          const before = `${menu.row} ${JSON.stringify(settings)}`;
          if (menu.handle(pressed) === 'start') return start();
          if (`${menu.row} ${JSON.stringify(settings)}` !== before) director.emit('menuMove');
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

        D.text(ctx, 'AniRumble', W / 2, 200, { size: 120 });
        D.text(ctx, 'Fuse two animals. Rumble!', W / 2, 260, { size: 30, fill: SELECTED });

        menu.rows().forEach((row, i) => {
          const on = i === menu.row;
          const text = on ? `<  ${rowText(row, settings, progress)}  >` : rowText(row, settings, progress);
          D.text(ctx, text, W / 2, ROW_Y + i * ROW_GAP, { size: 30, fill: on ? SELECTED : undefined });
        });
        const touch = director.env.touch?.active;
        const hint = touch ? 'Tap a setting to change it' : 'W/S or arrows: choose     A/D or arrows: change';
        D.text(ctx, hint, W / 2, 492, { size: touch ? 22 : 16, fill: '#f6d9a0' });
        if (frame % 60 < 42) {
          const prompt = touch ? 'Tap anywhere to start' : `Press ${AR.keyLabel('light')} to start`;
          D.text(ctx, prompt, W / 2, 548, { size: 34 });
        }
        D.text(ctx, 'Free to play. No ads, no accounts, nothing collected.', W / 2, H - 34, { size: 15, fill: '#f6d9a0' });
        D.text(ctx, AR.COPYRIGHT, W / 2, H - 12, { size: 13, fill: '#c9b8a8' });
      },
    };
  };
})(window.AR = window.AR || {});
