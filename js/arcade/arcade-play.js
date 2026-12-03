// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The Arcade mode of the fight screen (see js/scenes/fight.js): a fight
// against the run's current rival (js/arcade/ladder.js), at its CPU level.
// No rematch: after the match, punch or kick goes back to the ladder screen.
(function (AR) {
  'use strict';

  AR.createArcadePlay = function (director, match, picks, run) {
    const rival = run.rival;
    const play = AR.createCpuPlay(director, match, picks, rival.level);
    const total = run.rivals.length;
    if (rival.boss) match.battle.tags[1].text = 'BOSS';

    return Object.assign(play, {
      pauseItems: [{ id: 'resume', label: 'Resume' }, { id: 'title', label: 'Give up' }],
      tags: ['', rival.boss ? '(BOSS)' : '(CPU)'],
      note: `Arcade: fight ${run.stage + 1} of ${total}${rival.boss ? ' - BOSS' : ''} (${AR.CPU_LEVELS[rival.level].name})`,
      // Only fight time counts towards the run's time.
      played() { if (match.phase === 'fight') run.frames++; },
      overHint: (winner) => (winner === 0 ? 'Punch: next' : 'Punch: continue'),
      afterMatch(winner) {
        run.result(winner === 0);
        director.go('arcade', { run });
      },
      toSelect: () => play.afterMatch(match.winner),
    });
  };
})(window.AR = window.AR || {});
