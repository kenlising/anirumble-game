// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Rounds, timer and winner. Phases:
//   intro    - "ROUND 1... FIGHT!" (fighters frozen)
//   fight    - players in control, clock running
//   roundEnd - "KO!" or "TIME!" pause ("PERFECT!" too if the winner wasn't touched)
//   finish   - the match was won by a knockout: "FINISH IT!", the winner may
//              press Ultimate for its finisher (js/combat/finishers.js)
//   over     - someone won the match; punch to play again
(function (AR) {
  'use strict';

  const INTRO_FRAMES = 100;
  const ROUND_END_FRAMES = 150;
  const REMATCH_DELAY = 60;
  const STARTS = [[0.3, 1], [0.7, -1]]; // [x as share of width, facing] per player

  // events (optional): where to report 'round', 'fight', 'roundEnd' and 'matchOver' for sound.
  // platforms: the floating platforms (every real fight has them; [] for a flat floor).
  AR.createMatch = function ({ fighters, roundsToWin = 2, roundSeconds = 99, events = AR.createEvents(),
    platforms = AR.config.PLATFORMS }) {
    const battle = AR.createBattle({ fighters, events, platforms });
    const NO_INPUT = [AR.NO_INPUT, AR.NO_INPUT];
    const m = { battle, fighters, roundsToWin, wins: [0, 0], round: 0, timer: 0,
      phase: 'intro', phaseFrames: 0, endReason: null, roundWinner: null, perfect: false, winner: null, finisher: false };

    const setPhase = (p) => { m.phase = p; m.phaseFrames = 0; };

    function startRound() {
      m.round++;
      m.finisher = false;
      fighters.forEach((f, i) => AR.resetFighter(f, STARTS[i][0] * AR.config.WIDTH, STARTS[i][1]));
      m.timer = roundSeconds * 60;
      battle.reset();
      setPhase('intro');
      events.emit('round', { round: m.round, final: m.wins.every((w) => w === roundsToWin - 1) });
    }

    // Higher share of health left wins the round; equal is a draw (-1).
    function endRound(reason) {
      const [ra, rb] = fighters.map((f) => f.hp / f.maxHp);
      m.endReason = reason;
      m.roundWinner = ra === rb ? -1 : ra > rb ? 0 : 1;
      if (m.roundWinner === -1) m.wins = m.wins.map((w) => w + 1);
      else m.wins[m.roundWinner]++;
      // A perfect round: won without losing any health at all.
      m.perfect = m.roundWinner !== -1 && fighters[m.roundWinner].hp >= fighters[m.roundWinner].maxHp;
      if (m.roundWinner !== -1) fighters[m.roundWinner].cheer = 0; // the winner celebrates (js/animals/victory.js)
      setPhase('roundEnd');
      events.emit('roundEnd', { reason, perfect: m.perfect });
    }

    function finishRoundEnd() {
      const [doneA, doneB] = m.wins.map((w) => w >= roundsToWin);
      if (!doneA && !doneB) return startRound();
      m.winner = doneA && doneB ? -1 : doneA ? 0 : 1;
      setPhase('over');
      events.emit('matchOver', { winner: m.winner, name: m.winner >= 0 ? fighters[m.winner].name : null });
    }

    // This knockout won the match: time for "FINISH IT!".
    const wonByKo = () => m.endReason === 'KO' && m.roundWinner >= 0 && m.wins[m.roundWinner] >= roundsToWin;

    // "FINISH IT!": the winner's Ultimate starts its finisher; the match ends
    // once it has played (or when the chance is gone).
    function finishing(inputs) {
      if (!m.finisher && inputs[m.roundWinner]?.pressed.ultimate) {
        m.finisher = true;
        battle.finishOff(m.roundWinner);
      }
      if (m.finisher ? AR.finishers.done(fighters[m.roundWinner]) : m.phaseFrames >= AR.FINISH.window) finishRoundEnd();
    }

    m.restart = function () {
      m.wins = [0, 0];
      m.round = 0;
      m.winner = null;
      for (const f of fighters) f.meter = 0; // meter carries between rounds, not matches
      startRound();
    };

    // After a match: waiting for punch (rematch) or another choice.
    m.awaitingChoice = () => m.phase === 'over' && m.phaseFrames >= REMATCH_DELAY;

    m.update = function (inputs) {
      m.phaseFrames++;
      const live = m.phase === 'fight';
      battle.update(live ? inputs : NO_INPUT);
      for (const f of fighters) if (f.cheer != null) f.cheer++;

      if (m.phase === 'intro' && m.phaseFrames >= INTRO_FRAMES) { setPhase('fight'); events.emit('fight'); }
      else if (live && fighters.some((f) => f.state === 'ko')) endRound('KO');
      else if (live && --m.timer <= 0) endRound('TIME');
      else if (m.phase === 'roundEnd' && wonByKo() && m.phaseFrames >= AR.FINISH.after) { setPhase('finish'); events.emit('finishIt'); }
      else if (m.phase === 'roundEnd' && m.phaseFrames >= ROUND_END_FRAMES) finishRoundEnd();
      else if (m.phase === 'finish') finishing(inputs);
      else if (m.awaitingChoice() && inputs.some((i) => i.pressed.light)) m.restart();
    };

    m.restart();
    return m;
  };
})(window.AR = window.AR || {});
