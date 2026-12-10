// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The title screen's menu, as pages of buttons. The main page shows the kinds
// of play (vs the CPU, online, how to play, the Fusion Dex); choosing a kind
// opens its page, with its modes, its settings and a BACK button.
// Arrows move between buttons, punch presses one, kick (or Esc) goes back;
// touch and mouse press a button directly. Settings are changed in place
// (`settings` lives in director.env, so every screen sees it). No drawing here:
// js/scenes/title.js draws the buttons where they are laid out below.
(function (AR) {
  'use strict';

  AR.MODES = Object.freeze([
    Object.freeze({ id: 'cpu', name: 'QUICK FIGHT' }),
    Object.freeze({ id: 'rumble3d', name: '3D RUMBLE' }),
    Object.freeze({ id: 'firstPerson', name: 'FIRST PERSON' }),
    Object.freeze({ id: 'thirdPerson', name: 'THIRD PERSON' }),
    Object.freeze({ id: 'arcade', name: 'ARCADE' }),
    Object.freeze({ id: 'training', name: 'TRAINING' }),
    Object.freeze({ id: 'tutorial', name: 'HOW TO PLAY' }),
    Object.freeze({ id: 'online', name: 'PLAY ONLINE' }),
    Object.freeze({ id: 'dex', name: 'FUSION DEX' }),
  ]);

  AR.defaultSettings = () => ({ mode: 'cpu', level: 'normal', stage: 'random', sound: true });

  // Layout, in game pixels: two columns of big buttons, a row of small ones under them.
  const COL = [330, 650];
  const BIG = { w: 300, h: 92 };
  const MODE = { h: 80 };
  const THIRD = { w: 200, gap: 10 }; // three mode buttons across the same width as two
  const third = (i) => COL[0] + (THIRD.w + THIRD.gap) * i; // where the i-th of three starts
  const SMALL = { h: 46 };
  const rect = (x, y, w, h) => Object.freeze({ x, y, w, h });
  const button = (kind, target, r, about, more = {}) => Object.freeze({ kind, target, ...r, about, ...more });
  const freezeAll = (list) => Object.freeze(list.map(Object.freeze));

  // kind: 'page' opens a page, 'start' starts a mode, 'setting' changes a setting, 'back' goes back.
  AR.TITLE_PAGES = Object.freeze({
    main: Object.freeze({
      title: null,
      buttons: freezeAll([
        button('page', 'cpu', rect(COL[0], 300, BIG.w, BIG.h), 'Fight the computer: quick, arcade, training, or in 3D: side-on, first or third person.',
          { label: 'FIGHT THE CPU', sub: 'Quick, 3D, Arcade, more' }),
        button('page', 'online', rect(COL[1], 300, BIG.w, BIG.h), 'Play a friend over the internet, with a room code or quick play.',
          { label: 'ONLINE', sub: 'Play a friend' }),
        button('start', 'tutorial', rect(COL[0], 410, BIG.w, BIG.h), 'Learn the moves in short lessons.',
          { label: 'HOW TO PLAY', sub: 'Learn the moves' }),
        button('start', 'dex', rect(COL[1], 410, BIG.w, BIG.h), 'Every fusion you have found, with its moves.',
          { label: 'FUSION DEX', sub: 'dex' }),
        button('setting', 'sound', rect(550, 520, 180, SMALL.h), 'Sound on or off (the M key does it too).'),
      ]),
    }),
    cpu: Object.freeze({
      title: 'FIGHT THE CPU',
      buttons: freezeAll([
        // The top row: side-on fights; the row under it: the three ways to fight in 3D.
        button('start', 'cpu', rect(third(0), 312, THIRD.w, MODE.h), 'One match against the computer. Pick your fusion and fight.',
          { sub: 'One match' }),
        button('start', 'arcade', rect(third(1), 312, THIRD.w, MODE.h), 'Beat 6 rivals in a row. They get tougher as you go.',
          { sub: 'Beat 6 rivals' }),
        button('start', 'training', rect(third(2), 312, THIRD.w, MODE.h), 'Practise your moves on a dummy that never runs out of health.',
          { sub: 'On a dummy' }),
        button('start', 'rumble3d', rect(third(0), 402, THIRD.w, MODE.h), 'The same fight, drawn in 3D (on devices that can show 3D).',
          { sub: 'The fight in 3D' }),
        button('start', 'firstPerson', rect(third(1), 402, THIRD.w, MODE.h),
          'See the fight through your animal\'s eyes, in 3D. W walks at the foe, A and D step round it.',
          { sub: 'Through its eyes' }),
        button('start', 'thirdPerson', rect(third(2), 402, THIRD.w, MODE.h),
          'Fight from just behind your animal, in 3D. W walks at the foe, A and D step round it.',
          { sub: 'From behind it' }),
        button('setting', 'level', rect(330, 500, 175, SMALL.h), 'How well the computer fights, in every mode against it but Arcade.'),
        button('setting', 'stage', rect(515, 500, 280, SMALL.h), 'Where you fight (Arcade picks its own).'),
        button('back', 'main', rect(805, 500, 145, SMALL.h), 'Back to the main menu.'),
      ]),
    }),
    online: Object.freeze({
      title: 'ONLINE',
      buttons: freezeAll([
        button('start', 'online', rect(COL[0], 312, 620, MODE.h), 'Quick play with anyone, or share a room code with a friend.',
          { sub: 'Quick play or a room code' }),
        button('setting', 'stage', rect(330, 412, 315, SMALL.h), 'Where you fight.'),
        button('back', 'main', rect(655, 412, 295, SMALL.h), 'Back to the main menu.'),
      ]),
    }),
  });

  // Which main-page button holds each mode.
  const HOME = { cpu: 'cpu', rumble3d: 'cpu', firstPerson: 'cpu', thirdPerson: 'cpu', arcade: 'cpu', training: 'cpu', online: 'online', tutorial: 'tutorial', dex: 'dex' };

  const cycle = (list, value, dir) => list[(list.indexOf(value) + dir + list.length) % list.length];
  const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  const inside = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

  // A button's words. dexText: the Fusion Dex's count ("12/176 found").
  AR.titleButtonText = function (b, settings, dexText = '') {
    if (b.kind === 'setting') {
      if (b.target === 'sound') return `Sound: ${settings.sound ? 'On' : 'Off'}`;
      if (b.target === 'stage') return `Stage: ${AR.stageChoiceName(settings.stage ?? 'random')}`;
      return `CPU: ${AR.CPU_LEVELS[settings.level].name}`;
    }
    if (b.kind === 'back') return 'BACK';
    const label = b.label || AR.MODES.find((m) => m.id === b.target).name;
    return { label, sub: b.sub === 'dex' ? dexText : b.sub };
  };

  // The nearest button from `from` in direction (dx, dy), or null at the edge.
  // Buttons that overlap it across that direction (the same row or column) come first.
  function neighbour(buttons, from, dx, dy) {
    const [fx, fy] = centre(from);
    const inLine = (b) => (dx ? b.y < from.y + from.h && from.y < b.y + b.h : b.x < from.x + from.w && from.x < b.x + b.w);
    let best = null;
    let bestScore = Infinity;
    for (const b of buttons) {
      const [bx, by] = centre(b);
      const along = (bx - fx) * dx + (by - fy) * dy;
      if (b === from || along <= 0) continue;
      const score = along + Math.abs((bx - fx) * dy - (by - fy) * dx) * 2 + (inLine(b) ? 0 : 10000);
      if (score < bestScore) { best = b; bestScore = score; }
    }
    return best;
  }

  AR.createOptionsMenu = function (settings) {
    const menu = { page: 'main', focus: 0 };
    const buttons = () => AR.TITLE_PAGES[menu.page].buttons;
    const indexOf = (kind, target) => buttons().findIndex((b) => b.kind === kind && b.target === target);

    menu.buttons = buttons;
    menu.focused = () => buttons()[menu.focus];

    // Opens a page, with the button for the current mode picked (or the first one).
    function open(page, focusTarget = settings.mode) {
      menu.page = page;
      const kinds = page === 'main' ? ['page', 'start'] : ['start'];
      const target = page === 'main' ? HOME[focusTarget] || focusTarget : focusTarget;
      const found = Math.max(...kinds.map((k) => indexOf(k, target)));
      menu.focus = Math.max(0, found);
    }
    open('main');

    // Goes back a page. Returns false on the main page (nowhere to go).
    menu.back = function () {
      if (menu.page === 'main') return false;
      const from = menu.page;
      open('main', from);
      return true;
    };

    // Presses a button. Returns what happened: { start: mode }, 'open', 'back', 'change' or null.
    function press(b) {
      if (b.kind === 'start') { settings.mode = b.target; return { start: b.target }; }
      if (b.kind === 'page') { open(b.target); return 'open'; }
      if (b.kind === 'back') return menu.back() ? 'back' : null;
      if (b.target === 'sound') settings.sound = !settings.sound;
      if (b.target === 'level') settings.level = cycle(AR.CPU_LEVEL_IDS, settings.level, 1);
      if (b.target === 'stage') settings.stage = cycle(AR.STAGE_CHOICES, settings.stage ?? 'random', 1);
      return 'change';
    }

    // Keys: returns the same as press(), or 'move' when the highlight moved.
    menu.handle = function (pressed) {
      if (pressed.light) return press(menu.focused());
      if (pressed.heavy) return menu.back() ? 'back' : null;
      const dx = (pressed.right ? 1 : 0) - (pressed.left ? 1 : 0);
      const dy = (pressed.down ? 1 : 0) - (pressed.up ? 1 : 0);
      if (!dx && !dy) return null;
      const next = neighbour(buttons(), menu.focused(), dx, dy);
      if (!next) return null;
      menu.focus = buttons().indexOf(next);
      return 'move';
    };

    // Touch or mouse at (x, y): presses the button there, if any.
    menu.tap = function (x, y) {
      const i = buttons().findIndex((b) => inside(b, x, y));
      if (i < 0) return null;
      menu.focus = i;
      return press(buttons()[i]);
    };

    return menu;
  };
})(window.AR = window.AR || {});
