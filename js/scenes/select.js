// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Select screen: both players pick a body animal, then an animal to fuse in.
// Against the CPU, the CPU picks at random once player 1 is ready.
// When both are ready, a short "GET READY!" and the fight starts.
// Each card can show the details of one ability (special 1 key, or tap/click it).
// args.picks (optional): last match's choices, so cursors start on them.
(function (AR) {
  'use strict';

  const COUNTDOWN = 45;
  const DEFAULT_STARTS = ['pig', 'lion'];
  const STEPS = ['base', 'extra', 'ready'];

  AR.SCENES.select = function (director, { picks } = {}) {
    const { settings } = director.env;
    const vsCpu = settings.mode === 'cpu';
    const pickers = [0, 1].map((n) => AR.createPicker({
      start: picks ? picks[n].base : DEFAULT_STARTS[n],
      rand: director.env.rand, // for the "?" tile
    }));
    const cpuPicker = vsCpu ? AR.createCpuPicker(pickers[1], director.env.rand) : null;
    const humans = vsCpu ? 1 : 2;
    const view = AR.createSelectView();
    let countdown = null;
    const info = AR.createAbilityInfo(pickers, director.emit); // ability details on the cards
    let frame = 0;

    // Runs a picker action and reports what changed, for sound:
    // a pick (step forward), an undo (step back) or a cursor move.
    function watch(p, action) {
      const [step, cursor] = [STEPS.indexOf(p.step), p.cursor];
      const result = action();
      const now = STEPS.indexOf(p.step);
      if (now > step) director.emit('menuPick');
      else if (now < step || result === 'back') director.emit('menuBack');
      else if (p.cursor !== cursor) director.emit('menuMove');
      return result;
    }

    return {
      pickers,
      info: info.open,
      update(inputs) {
        frame++;
        view.tick();
        for (let n = 0; n < humans; n++) {
          if (inputs[n].pressed.special1) info.next(n);
          if (watch(pickers[n], () => pickers[n].handle(inputs[n].pressed)) === 'back') return director.go('title');
        }
        if (cpuPicker) watch(pickers[1], () => cpuPicker.update(pickers[0].step === 'ready'));
        info.refresh(); // a different fighter on a card: its old details no longer apply
        const ready = pickers.every((p) => p.step === 'ready');
        countdown = !ready ? null : countdown === null ? COUNTDOWN : countdown - 1;
        if (countdown === 0) director.go('fight', { picks: pickers.map((p) => p.preview()) });
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        view.draw(ctx, pickers, countdown, frame, {
          cpuLevel: vsCpu ? AR.CPU_LEVELS[settings.level].name : null,
          touch: Boolean(director.env.touch?.active),
          info: info.open,
        });
      },
      // Touch or mouse (player 1): tap a tile to select it, tap it again or
      // CONFIRM to confirm; BACK undoes. Tapping an ability shows its details.
      tap(x, y) {
        if (info.tap(x, y)) return;
        const button = AR.selectButtonAt(x, y);
        if (button === 'confirm') return watch(pickers[0], pickers[0].confirm);
        if (button === 'back') return this.escape();
        const i = AR.selectTileAt(x, y);
        if (i >= 0) watch(pickers[0], () => pickers[0].tapTile(i));
      },
      // Esc / BACK: undo player 1's last pick, or leave when there is none.
      escape() {
        director.emit('menuBack');
        if (pickers[0].step === 'base') director.go('title');
        else pickers[0].handle({ heavy: true });
      },
    };
  };
})(window.AR = window.AR || {});
