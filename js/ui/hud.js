// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Heads-up display: health and ultimate meters, skills with cooldowns, timer,
// round markers, announcer, ultimate banner and help line.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, METER_MAX } = AR.config;
  const BAR_W = 500;
  const METER_W = 300;
  const HEALTH_COLOR = '#ffd23c';
  const METER_COLOR = '#5ad8ff';
  const READY = '#ffe9a8';
  const COOLING = '#9c8a80';
  const HELP = [
    'P1: A/D move  W jump  S block  F punch  G kick  R/T specials  H ultimate',
    'P2: arrows move/jump/block  K punch  L kick  I/O specials  P ultimate',
  ];

  function announcement(m) {
    const name = (i) => m.fighters[i].name;
    if (m.phase === 'intro') return m.phaseFrames < 55 ? [`ROUND ${m.round}`] : ['FIGHT!'];
    if (m.phase === 'roundEnd') return [m.endReason === 'KO' ? 'K.O.!' : 'TIME!'];
    if (m.phase === 'over') {
      return [m.winner === -1 ? 'DRAW!' : `${name(m.winner)} WINS!`, 'Punch: play again     Kick: change animals'];
    }
    return [];
  }

  // Lines listing a fighter's specials and ultimate, dimmed while unavailable.
  // keys: which player's controls to show (0 or 1), or null for none (the CPU,
  // or the other player online).
  function skillLines(f, keys, touch) {
    const keyed = (slot, text) => (keys !== null ? `${AR.controlLabel(keys, slot, touch)}  ${text}` : text);
    const lines = ['special1', 'special2'].filter((s) => f.skills[s]).map((slot) => {
      const cd = f.cooldowns[slot];
      const name = AR.SPECIALS[f.skills[slot]].name;
      return { text: keyed(slot, `${name}${cd > 0 ? `  ${Math.ceil(cd / 60)}s` : ''}`), ready: cd <= 0 };
    });
    if (f.ultimate) {
      const ready = f.meter >= METER_MAX;
      lines.push({ text: keyed('ultimate', `${f.ultimate.name}${ready ? '  READY!' : ''}`), ready });
    }
    return lines;
  }

  AR.createHud = function () {
    const trail = [1, 1]; // lagging health shown in red behind the real health

    function drawSide(ctx, m, i, { controls, touch }) {
      const f = m.fighters[i];
      const ratio = f.hp / f.maxHp;
      trail[i] = ratio > trail[i] ? ratio : Math.max(ratio, trail[i] - 0.006);
      const right = i === 1;
      const edge = right ? W - 40 : 40;
      const align = right ? 'right' : 'left';

      AR.draw.bar(ctx, right ? edge - BAR_W : edge, 32, BAR_W, 30, ratio, { fill: HEALTH_COLOR, trail: trail[i], fromRight: right });
      AR.draw.bar(ctx, right ? edge - METER_W : edge, 74, METER_W, 10, f.meter / METER_MAX, { fill: METER_COLOR, fromRight: right });
      AR.draw.text(ctx, f.name, edge, 118, { size: 24, align });
      skillLines(f, controls[i], touch).forEach((line, n) => {
        AR.draw.text(ctx, line.text, edge, 142 + n * (touch ? 26 : 22), { size: touch ? 20 : 15, align, fill: line.ready ? READY : COOLING });
      });

      for (let r = 0; r < m.roundsToWin; r++) {
        const px = right ? W / 2 + 90 + r * 30 : W / 2 - 90 - r * 30;
        AR.draw.circle(ctx, px, 92, 11, AR.draw.OUTLINE);
        AR.draw.circle(ctx, px, 92, 7, r < m.wins[i] ? HEALTH_COLOR : '#4a2a35');
      }
    }

    return {
      // controls: per side, whose keys to show (0 = player 1's, 1 = player 2's, null = none).
      // note: a line under the help ("vs CPU (Hard)"), or null.
      // touch: touch controls are showing (keyboard help is hidden).
      draw(ctx, m, { controls = [0, 1], note = null, touch = false } = {}) {
        drawSide(ctx, m, 0, { controls, touch });
        drawSide(ctx, m, 1, { controls, touch });

        AR.draw.circle(ctx, W / 2, 50, 44, AR.draw.OUTLINE);
        AR.draw.text(ctx, String(Math.ceil(m.timer / 60)), W / 2, 66, { size: 44 });

        const banner = m.battle.banner;
        if (banner) {
          AR.draw.text(ctx, banner.owner.name, W / 2, H / 2 - 110, { size: 32 });
          AR.draw.text(ctx, `${banner.text}!`, W / 2, H / 2 - 40, { size: 84, fill: METER_COLOR });
        }

        const [big, small] = announcement(m);
        if (big) AR.draw.text(ctx, big, W / 2, H / 2 - 50, { size: 110 });
        if (small) AR.draw.text(ctx, small, W / 2, H / 2 + 5, { size: 30 });

        const shown = HELP.filter((_, n) => controls.includes(n));
        const help = touch ? [] : note ? [...shown, note].slice(-2) : shown;
        help.forEach((line, i) => AR.draw.text(ctx, line, W / 2, H - 46 + i * 28, { size: 18 }));
      },
    };
  };
})(window.AR = window.AR || {});
