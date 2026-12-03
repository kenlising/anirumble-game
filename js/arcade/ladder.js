// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Arcade mode's ladder: six CPU rivals in a row, each harder than the last,
// ending with a boss (a tougher, stronger fusion). Losing costs a "continue"
// and the same fight starts again: there is no limit, the results just show
// how many were used, and the total fight time. Each rival is fought on a
// stage of its own; the boss always at the Zodiac Temple.
(function (AR) {
  'use strict';

  // The CPU level of each rival, in order. The last rival is the boss.
  AR.ARCADE_LEVELS = Object.freeze(['easy', 'easy', 'normal', 'normal', 'hard', 'hard']);

  // A random order of items (Fisher-Yates), using rand() for every choice.
  function shuffled(items, rand) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // pick: the player's fusion { base, extra }. Every rival has a different body.
  AR.createArcadeRun = function ({ pick, rand = Math.random }) {
    const bodies = shuffled(AR.ROSTER.map((a) => a.id), rand).slice(0, AR.ARCADE_LEVELS.length);
    const last = AR.ARCADE_LEVELS.length - 1;
    const drafts = bodies.map((base, i) => {
      const other = AR.ROSTER[Math.floor(rand() * AR.ROSTER.length)].id;
      return { base, extra: other === base ? null : other, level: AR.ARCADE_LEVELS[i], boss: i === last };
    });
    const places = shuffled(AR.STAGE_IDS.filter((id) => id !== AR.BOSS_STAGE), rand);
    const rivals = drafts.map((r, i) => Object.freeze({ ...r, stageId: r.boss ? AR.BOSS_STAGE : places[i % places.length] }));

    const run = {
      pick: { base: pick.base, extra: pick.extra ?? null, skin: pick.skin ?? 'classic' },
      rivals: Object.freeze(rivals),
      stage: 0,       // the rival being fought (0-5); 6 = cleared
      continues: 0,   // fights lost and tried again
      frames: 0,      // fight time so far (1/60 s each)
      lost: false,    // the last fight was lost: try again or give up
      get rival() { return rivals[run.stage] || null; },
      get cleared() { return run.stage >= rivals.length; },
      // The result of a fight against the current rival.
      result(won) {
        if (run.cleared) return;
        if (won) { run.stage++; run.lost = false; } else run.lost = true;
      },
      // After a loss: the same fight again, costing a continue.
      retry() {
        if (!run.lost) return;
        run.lost = false;
        run.continues++;
      },
    };
    return run;
  };

  // Fight time as "m:ss".
  AR.formatTime = (frames) => {
    const s = Math.floor(frames / 60);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
})(window.AR = window.AR || {});
