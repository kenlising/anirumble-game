// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Arcade screen, between fights (js/arcade/ladder.js holds the run):
//   next rival   - punch: fight   kick / Esc: give up (back to the title)
//   after a loss - punch: try again (a continue)   kick / Esc: give up
//   cleared      - the results; any button: back to the title
// Clearing Arcade puts a star on the fusion in the Fusion Dex.
(function (AR) {
  'use strict';

  AR.SCENES.arcade = function (director, { run }) {
    const view = AR.createArcadeView();
    let newStar = false;
    let newSkins = []; // colour skins this clear unlocked (Golden)
    if (run.cleared && !run.recorded) {
      run.recorded = true; // only once, even if this screen is shown again
      const progress = AR.progressFor(director.env);
      ({ result: newStar, earned: newSkins } = AR.skinsEarnedBy(progress, run.pick.base, () => progress.recordClear(run.pick)));
    }

    function fight() {
      director.emit('menuPick');
      run.retry(); // only counts after a loss
      director.go('fight', { picks: [run.pick, run.rival], arcade: run });
    }

    function quit() {
      director.emit('menuBack');
      director.go('title');
    }

    const go = () => (run.cleared ? quit() : fight());

    return {
      run,
      update(inputs) {
        view.tick();
        const { pressed } = inputs[0];
        if (pressed.light) return go();
        if (pressed.heavy) return quit();
      },
      draw(ctx) {
        if (run.rival) director.env.arena.use(run.rival.stageId); // a preview of the next fight's stage
        director.env.arena.draw(ctx);
        AR.draw.cover(ctx, 'rgba(43, 15, 21, 0.55)');
        view.draw(ctx, run, { newStar, newSkins, touch: Boolean(director.env.touch?.active) });
      },
      // Touch or mouse: the two big buttons. On the results, a tap anywhere is OK.
      tap(x, y) {
        if (run.cleared) return quit();
        const button = AR.arcadeButtonAt(x, y);
        if (button === 'go') fight();
        if (button === 'quit') quit();
      },
      escape: quit,
    };
  };
})(window.AR = window.AR || {});
