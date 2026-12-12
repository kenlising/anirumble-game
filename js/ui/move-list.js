// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// The move list shown beside the pause menu: a fighter's basic controls, then
// each ability (SPECIAL / ULTIMATE / TRAIT) with its key and what it does.
(function (AR) {
  'use strict';

  const D = AR.draw;
  const KIND_COLORS = Object.freeze({ SPECIAL: '#5ad8ff', ULTIMATE: '#ffd23c', TRAIT: '#9be15d' });
  const DIM = '#c9b8a8';
  const PAD = 18;
  const WRAP = 34; // characters per description line

  AR.MOVE_LIST_KIND_COLORS = KIND_COLORS;

  // box: { x, y, w, h }. keys: show this device's keys (false for the CPU, or
  // the friend online). tag: shown after the name, e.g. "(CPU)".
  AR.drawMoveList = function (ctx, f, box, { keys, tag = '', touch = false, color, scheme = null }) {
    const left = { align: 'left' };
    const key = (action) => AR.controlLabel(action, touch, scheme);
    const fp = scheme === 'roam'; // first or third person: walking round the foe
    D.panel(ctx, box.x, box.y, box.w, box.h, 'rgba(29, 10, 16, 0.94)');
    let y = box.y + 34;
    D.text(ctx, `${f.name}${tag ? `  ${tag}` : ''}`, box.x + PAD, y, { ...left, size: 22, fill: color });
    if (keys) {
      y += 26;
      const basics = touch ? (fp ? 'Stick: walk, step round.  JUMP, hold BLOCK.' : 'Stick: move.  JUMP jumps, hold BLOCK.')
        : `${key('light')} punch  ${key('heavy')} kick  both: throw  ${key('block')} block  ${key('jump')} jump`;
      D.text(ctx, basics, box.x + PAD, y, { ...left, size: 14, fill: DIM });
      y += 18;
      const aimed = touch ? 'Up/down + hit: high/low.  PUNCH+KICK: throw.'
        : `Hold ${key('up')}: uppercut, high kick.  ${key('down')}: low jab, sweep.`;
      D.text(ctx, aimed, box.x + PAD, y, { ...left, size: 14, fill: DIM });
    }
    for (const row of AR.describeFighter(f)) {
      y += 30;
      D.text(ctx, row.kind, box.x + PAD, y, { ...left, size: 12, fill: KIND_COLORS[row.kind] });
      const keyText = row.slot && keys ? `${key(row.slot)}  ` : '';
      D.text(ctx, keyText + row.name, box.x + PAD + 82, y, { ...left, size: 17 });
      // Recharge times are left out: the fight screen already shows them counting down.
      const facts = row.facts.filter((t) => !t.startsWith('Recharges'));
      for (const line of facts.flatMap((t) => D.wrap(t, WRAP))) {
        y += 19;
        D.text(ctx, line, box.x + PAD + 82, y, { ...left, size: 13, fill: DIM });
      }
    }
    return y; // where the list ended (tests check it fits)
  };
})(window.AR = window.AR || {});
