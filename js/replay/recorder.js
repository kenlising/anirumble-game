// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Records a fight so its highlights can be replayed (js/replay/highlights.js).
// The rules always do the same thing with the same buttons, so a fight can be
// played again exactly from what was pressed each frame (and, walking round in
// 3D, which way each fighter sidestepped). Alongside, it notes the big moments:
// knockouts, ultimates and hard hits (a combo counts as one).
// The victory replay keeps to the winner's own moments, ending on the blow
// that won the match (kind 'final') when the last round ended in a knockout.
//   AR.createRecorder() -> { reset(roam), record(inputs, strafes, before, match), snapshot(match),
//                            recording, clips(max), victory(winner, max) }
(function (AR) {
  'use strict';

  const CLIP = Object.freeze({
    before: 120,    // frames shown before a moment
    after: 60,      // and after it
    afterKo: 100,   // a knockout gets longer to land
    finisher: 150,  // and a finisher (shown after the winning blow, or on its own) longer still
    apart: 150,     // two moments closer than this make one clip
    combo: 60,      // hits by the same fighter this close together add up
    most: 3,        // clips at most
  });
  AR.REPLAY_CLIP = CLIP;
  const SCORE = Object.freeze({ ko: 100, ultimate: 40, finisher: 150 }); // a hit scores its damage

  const copy = (i) => ({ held: { ...i.held }, pressed: { ...i.pressed } });

  AR.createRecorder = function () {
    let frames = [];  // [[input, input], [strafe, strafe]] per frame the rules ran
    let moments = []; // { frame, score, hero (who did it: 0 or 1), kind }
    let start = null; // where the walking-round line was when it began
    let lastEnd = -1;  // the frame the latest round ended on
    let chosen = null; // the clips last worked out, until the next frame: { key, list }

    return {
      // A new match begins (roam: the walking-round line, or null).
      reset(roam = null) {
        frames = [];
        moments = [];
        lastEnd = -1;
        chosen = null;
        start = roam ? { angle: roam.angle, at: [...roam.at], deck: { at: [...roam.deck.at] } } : null;
      },

      // How things stand just before a frame runs, for record() to compare with.
      snapshot: (match) => ({ hp: match.fighters.map((f) => f.hp), phase: match.phase, banner: match.battle.banner, finisher: match.finisher }),

      // A frame the rules just ran with these buttons (and sidesteps, [player 1, CPU]); `before` from snapshot().
      record(inputs, strafes, before, match) {
        frames.push([inputs.map(copy), [...strafes]]);
        const frame = frames.length - 1;
        chosen = null;
        match.fighters.forEach((f, k) => {
          const damage = before.hp[k] - f.hp;
          if (damage > 0) moments.push({ frame, score: damage, hero: 1 - k, kind: 'hit' });
        });
        const banner = match.battle.banner;
        if (banner && banner !== before.banner) {
          moments.push({ frame, score: SCORE.ultimate, hero: Math.max(0, match.fighters.indexOf(banner.owner)), kind: 'ultimate' });
        }
        if (before.phase === 'fight' && match.phase === 'roundEnd') lastEnd = frame;
        if (match.finisher && !before.finisher) moments.push({ frame, score: SCORE.finisher, hero: match.roundWinner, kind: 'finisher' });
        if (before.phase === 'fight' && match.phase === 'roundEnd' && match.roundWinner >= 0 && match.fighters[1 - match.roundWinner].hp <= 0) {
          moments.push({ frame, score: SCORE.ko, hero: match.roundWinner, kind: 'ko' });
        }
      },

      get recording() { return { frames, start }; },

      // Something worth showing happened (so there are highlights).
      get any() { return moments.length > 0; },

      // The best moments as clips, in the order they happened:
      // [{ from, to, key (the moment's frame), hero, kind }].
      clips(most = CLIP.most) { return remember(`all ${most}`, () => pick(most, moments, null)); },

      // How the winner (0 or 1) won: their own best moments, the last the
      // match-winning knockout. A draw has no winner: the usual clips then.
      victory(winner, most = CLIP.most) {
        if (winner !== 0 && winner !== 1) return this.clips(most);
        const mine = moments.filter((m) => m.hero === winner);
        const final = mine.find((m) => m.kind === 'ko' && m.frame === lastEnd) || null;
        return remember(`won ${winner} ${most}`, () => pick(most, mine, final));
      },
    };

    function remember(key, work) {
      if (chosen?.key !== key) chosen = { key, list: work() };
      return chosen.list;
    }

    // Where a clip round moment m ends: a finisher's plays out; the winning blow runs on into the finisher after it.
    function endOf(m, must) {
      if (m.kind === 'finisher') return m.frame + CLIP.finisher;
      const fin = m === must && moments.find((o) => o.kind === 'finisher' && o.frame > m.frame);
      return fin ? fin.frame + CLIP.finisher : m.frame + (m.kind === 'ko' ? CLIP.afterKo : CLIP.after);
    }

    // -> near(m): the score of the hits by m's fighter within CLIP.combo frames of it (m itself not counted).
    // Moments are kept in frame order, so running totals and a binary search keep this quick in long fights.
    function comboScores() {
      const hits = [0, 1].map((hero) => moments.filter((o) => o.kind === 'hit' && o.hero === hero));
      const sums = hits.map((list) => list.reduce((acc, o) => { acc.push(acc[acc.length - 1] + o.score); return acc; }, [0]));
      const firstAfter = (list, frame) => { // the first index whose frame is > frame
        let lo = 0, hi = list.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].frame > frame) hi = mid; else lo = mid + 1; }
        return lo;
      };
      return (m) => {
        const list = hits[m.hero], sum = sums[m.hero];
        if (!list) return 0;
        const total = sum[firstAfter(list, m.frame + CLIP.combo)] - sum[firstAfter(list, m.frame - CLIP.combo - 1)];
        return m.kind === 'hit' ? total - m.score : total;
      };
    }

    // Works out the clips from these moments (see clips()); `must`, if any, is always one of them.
    function pick(most, from, must) {
      // A combo scores all its hits; a knockout or ultimate also scores the hits round it.
      const near = comboScores();
      const scored = from.map((m) => ({ ...m, total: m.score + near(m) }));
      const best = must ? [scored[from.indexOf(must)]] : [];
      for (const m of scored.sort((a, b) => b.total - a.total || a.frame - b.frame)) {
        if (best.length >= most) break;
        if (best.includes(m) || best.some((c) => Math.abs(c.frame - m.frame) < CLIP.apart)) continue;
        best.push(m);
      }
      return best.sort((a, b) => a.frame - b.frame).map((m) => Object.freeze({
        from: Math.max(0, m.frame - CLIP.before),
        to: Math.min(frames.length, endOf(m, must)),
        key: m.frame, hero: m.hero, kind: must && m.frame === must.frame && m.kind === 'ko' ? 'final' : m.kind,
      }));
    }
  };
})(window.AR = window.AR || {});
