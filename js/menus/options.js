// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Title screen options: game mode (vs CPU, 3D vs CPU, Arcade, Training, How to play, online, or
// the Fusion Dex to browse), CPU difficulty (vs CPU only), the stage (vs CPU and online:
// Arcade picks its own) and sound on/off. Changes `settings`
// in place (it lives in director.env, so every screen sees it).
// Up/down picks a row, left/right changes it, punch starts.
(function (AR) {
  'use strict';

  AR.MODES = Object.freeze([
    Object.freeze({ id: 'cpu', name: '1 PLAYER vs CPU' }),
    Object.freeze({ id: 'rumble3d', name: '3D RUMBLE vs CPU' }),
    Object.freeze({ id: 'arcade', name: 'ARCADE: beat 6 rivals' }),
    Object.freeze({ id: 'training', name: 'TRAINING' }),
    Object.freeze({ id: 'tutorial', name: 'HOW TO PLAY' }),
    Object.freeze({ id: 'online', name: 'ONLINE with a friend' }),
    Object.freeze({ id: 'dex', name: 'FUSION DEX' }),
  ]);

  AR.defaultSettings = () => ({ mode: 'cpu', level: 'normal', stage: 'random', sound: true });

  // Which rows each mode shows.
  const ROWS = { cpu: ['mode', 'level', 'stage', 'sound'], rumble3d: ['mode', 'level', 'stage', 'sound'],
    training: ['mode', 'stage', 'sound'], online: ['mode', 'stage', 'sound'] };

  const cycle = (list, value, dir) => list[(list.indexOf(value) + dir + list.length) % list.length];

  AR.createOptionsMenu = function (settings) {
    const menu = { row: 0 };

    // Difficulty only matters (and only shows) against the CPU; the stage only
    // where the player chooses it.
    menu.rows = () => ROWS[settings.mode] || ['mode', 'sound'];

    // Returns 'start' when the player wants to begin.
    menu.handle = function (pressed) {
      if (pressed.light) return 'start';
      const rows = menu.rows();
      const vertical = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0);
      menu.row = (menu.row + vertical + rows.length) % rows.length;
      const dir = (pressed.right ? 1 : 0) - (pressed.left ? 1 : 0);
      if (dir && rows[menu.row] === 'mode') settings.mode = cycle(AR.MODES.map((m) => m.id), settings.mode, dir);
      if (dir && rows[menu.row] === 'level') settings.level = cycle(AR.CPU_LEVEL_IDS, settings.level, dir);
      if (dir && rows[menu.row] === 'stage') settings.stage = cycle(AR.STAGE_CHOICES, settings.stage ?? 'random', dir);
      if (dir && rows[menu.row] === 'sound') settings.sound = !settings.sound;
      // Rows can disappear (difficulty only vs the CPU): stay on the same setting.
      menu.row = Math.max(0, menu.rows().indexOf(rows[menu.row]));
      return null;
    };

    // Touch: tapping a row changes its value (forward, wrapping around).
    menu.tapRow = function (i) {
      if (i < 0 || i >= menu.rows().length) return;
      menu.row = i;
      menu.handle({ right: true });
    };

    return menu;
  };
})(window.AR = window.AR || {});
