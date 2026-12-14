// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Heads-up display: health and ultimate meters, skills with cooldowns, timer,
// round markers, announcer, ultimate banner, combo counters and help line.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H, METER_MAX } = AR.config;
  const BAR_W = 500;
  const METER_W = 300;
  const HEALTH_COLOR = '#ffd23c';
  const METER_COLOR = '#5ad8ff';
  const READY = '#ffe9a8';
  const COOLING = '#9c8a80';
  // The help line along the bottom, for each control scheme (js/input/bindings.js).
  const HELP = Object.freeze({
    sideOn: 'A/D move (twice: dash)  W/Space jump  S/V block  W/S + hit: high/low  F punch  G kick  F+G throw  R/T specials  H ult',
    roam: 'W/S forward/back  A/D step round  Space jump  V block  W/S + hit: high/low  F punch  G kick  F+G throw  R/T specials  H ult',
  });
  const COMBO_Y = 250;
  const INJURY_COLOR = '#ff7a6b';
  const COMBO_COLOR = '#ffd23c';

  AR.OVER_HINT = 'Punch: play again     Kick: change animals'; // after the match, unless the mode has its own
  // overHint: what to press after the match (Arcade has its own), or null.
  function announcement(m, overHint) {
    const name = (i) => m.fighters[i].name;
    if (m.phase === 'intro') return m.phaseFrames < 55 ? [`ROUND ${m.round}`] : ['FIGHT!'];
    if (m.phase === 'roundEnd') return [m.endReason === 'KO' ? 'K.O.!' : 'TIME!', m.perfect ? 'PERFECT!' : null];
    if (m.phase === 'finish') return m.finisher ? [] : ['FINISH IT!', `${name(m.roundWinner)}: press Ultimate`];
    if (m.phase === 'over') {
      return [m.winner === -1 ? 'DRAW!' : `${name(m.winner)} WINS!`, overHint || AR.OVER_HINT];
    }
    return [];
  }

  // Lines listing a fighter's specials and ultimate, dimmed while unavailable.
  // keys: show this device's keys (false for the CPU, or the friend online).
  function skillLines(f, keys, touch) {
    const keyed = (slot, text) => (keys ? `${AR.controlLabel(slot, touch)}  ${text}` : text);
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

  // "5 HITS" and the damage under fighter i's skills while their combo runs,
  // fading once it ends. Grows a little with every hit.
  function drawCombo(ctx, m, i) {
    const c = m.battle.combos?.shown(i);
    if (!c) return;
    const right = i === 1;
    const edge = right ? W - 40 : 40;
    const align = right ? 'right' : 'left';
    ctx.globalAlpha = c.fade;
    AR.draw.text(ctx, `${c.hits} HITS`, edge, COMBO_Y, { size: Math.min(56, 34 + c.hits * 3), align, fill: COMBO_COLOR });
    AR.draw.text(ctx, `${Math.round(c.damage)} damage`, edge, COMBO_Y + 30, { size: 20, align });
    ctx.globalAlpha = 1;
  }

  AR.createHud = function () {
    const trail = [1, 1]; // lagging health shown in red behind the real health

    function drawSide(ctx, m, i, { keys, touch }) {
      const f = m.fighters[i];
      const ratio = f.hp / f.maxHp;
      trail[i] = ratio > trail[i] ? ratio : Math.max(ratio, trail[i] - 0.006);
      const right = i === 1;
      const edge = right ? W - 40 : 40;
      const align = right ? 'right' : 'left';

      AR.draw.bar(ctx, right ? edge - BAR_W : edge, 32, BAR_W, 30, ratio, { fill: HEALTH_COLOR, trail: trail[i], fromRight: right });
      AR.draw.bar(ctx, right ? edge - METER_W : edge, 74, METER_W, 10, f.meter / METER_MAX, { fill: METER_COLOR, fromRight: right });
      AR.draw.text(ctx, f.name, edge, 118, { size: 24, align });
      const lines = skillLines(f, keys[i], touch);
      const step = touch ? 26 : 22;
      lines.forEach((line, n) => {
        AR.draw.text(ctx, line.text, edge, 142 + n * step, { size: touch ? 20 : 15, align, fill: line.ready ? READY : COOLING });
      });
      // This round's injuries (js/combat/injuries.js), under the skills.
      const hurt = f.injury?.has.map((id) => AR.INJURIES[id].name).join('  ');
      if (hurt) AR.draw.text(ctx, hurt, edge, 142 + lines.length * step + 2, { size: touch ? 18 : 15, align, fill: INJURY_COLOR });

      for (let r = 0; r < m.roundsToWin; r++) {
        const px = right ? W / 2 + 90 + r * 30 : W / 2 - 90 - r * 30;
        AR.draw.circle(ctx, px, 92, 11, AR.draw.OUTLINE);
        AR.draw.circle(ctx, px, 92, 7, r < m.wins[i] ? HEALTH_COLOR : '#4a2a35');
      }
    }

    return {
      // keys: per side, whether to show this device's keys beside the skills.
      // note: a line under the help ("vs CPU (Hard)"), or null.
      // touch: touch controls are showing (keyboard help is hidden).
      // overHint: replaces "Punch: play again..." after the match, or null.
      // help: false hides the keys along the bottom (a replay has its own).
      draw(ctx, m, { keys = [true, false], note = null, touch = false, overHint = null, scheme = null, help: showHelp = true } = {}) {
        drawSide(ctx, m, 0, { keys, touch });
        drawSide(ctx, m, 1, { keys, touch });
        drawCombo(ctx, m, 0);
        drawCombo(ctx, m, 1);

        AR.draw.circle(ctx, W / 2, 50, 44, AR.draw.OUTLINE);
        AR.draw.text(ctx, String(Math.ceil(m.timer / 60)), W / 2, 66, { size: 44 });

        const banner = m.battle.banner;
        if (banner) {
          AR.draw.text(ctx, banner.owner.name, W / 2, H / 2 - 110, { size: 32 });
          AR.draw.text(ctx, `${banner.text}!`, W / 2, H / 2 - 40, { size: 84, fill: METER_COLOR });
        }

        const [big, small] = announcement(m, overHint);
        if (big) AR.draw.text(ctx, big, W / 2, H / 2 - 50, { size: 110 });
        if (small === 'PERFECT!') AR.draw.text(ctx, small, W / 2, H / 2 + 30, { size: 64, fill: COMBO_COLOR });
        else if (small) AR.draw.text(ctx, small, W / 2, H / 2 + 5, { size: 30 });

        const help = touch || !showHelp ? [] : [HELP[scheme === 'roam' ? 'roam' : 'sideOn'], note].filter(Boolean);
        help.forEach((line, i) => AR.draw.text(ctx, line, W / 2, H - 46 + i * 28, { size: 18 }));
      },
    };
  };
})(window.AR = window.AR || {});
