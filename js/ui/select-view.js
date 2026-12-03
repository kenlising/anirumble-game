// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the select screen: the animal grid (with the "?" random tile) and a
// "how fusion works" guide in the middle, and a card per player showing their
// step, fighter, stats and abilities, each labelled SPECIAL / ULTIMATE / TRAIT.
// Tapping (or clicking) an ability, or pressing the special 1 key, opens a
// panel describing it. On touch screens it adds big CONFIRM and BACK buttons.
(function (AR) {
  'use strict';

  const { WIDTH: W, PLAYER_COLORS } = AR.config;
  const D = AR.draw;
  const COLS = AR.PICKER_COLS;
  const TILE = 128;
  const GAP = 10;
  const GRID_X = (W - (COLS * TILE + (COLS - 1) * GAP)) / 2;
  const GRID_Y = 62;
  const GRID_BOTTOM = GRID_Y + Math.ceil(AR.PICKER_TILES / COLS) * (TILE + GAP) - GAP;
  const GUIDE = { x: 410, y: GRID_BOTTOM + 12, w: 460, h: 700 - GRID_BOTTOM - 12 };
  const CARD_W = 360;
  const CARD_X = [30, W - 30 - CARD_W];
  const PLAYER_TINTS = ['rgba(255, 107, 90, 0.35)', 'rgba(90, 180, 255, 0.35)'];
  const DIM = '#c9b8a8';
  const STATS = [['Health', (f) => f.maxHp, 170], ['Power', (f) => f.stats.power, 1.4],
    ['Speed', (f) => f.stats.speed, 7], ['Jump', (f) => f.stats.jump, 25]];
  // What each step asks the player, shown big on their card.
  const STEPS = {
    base: ['STEP 1 OF 2', 'Choose your BODY'],
    extra: ['STEP 2 OF 2', 'Choose a FUSION'],
    ready: ['', 'READY!'],
  };
  const HOW_FUSION_WORKS = [
    'BODY (1st pick): look, stats, special 1',
    'FUSION (2nd pick): parts, special 2, trait',
    'Same animal twice = PUREBRED (stronger)',
    '?  = a random animal',
  ];
  // The ability rows on each card, and the colour of each kind's label.
  const ROW_Y = 552;
  const ROW_GAP = 26;
  const KIND_COLORS = { SPECIAL: '#5ad8ff', ULTIMATE: '#ffd23c', TRAIT: '#9be15d' };
  const INFO = { y: 128, h: 254 }; // the details panel, over the fighter picture
  const rowBox = (n, i) => ({ x: CARD_X[n] + 12, y: ROW_Y + i * ROW_GAP - 20, w: CARD_W - 24, h: ROW_GAP });
  const MAX_ROWS = 5; // two specials, an ultimate, two traits
  AR.SELECT_MAX_ROWS = MAX_ROWS;
  AR.selectRowBox = rowBox; // where row i of player n's card is (for tapping)
  const CONFIRM_LABELS = { base: 'CONFIRM BODY', extra: 'CONFIRM FUSION', ready: 'READY' };

  // Big touch buttons under the guide text.
  const BUTTON_Y = 628;
  AR.SELECT_BUTTONS = Object.freeze({
    confirm: Object.freeze({ x: 425, y: BUTTON_Y, w: 210, h: 62 }),
    back: Object.freeze({ x: 645, y: BUTTON_Y, w: 210, h: 62 }),
  });

  const tileAt = (i) => [GRID_X + (i % COLS) * (TILE + GAP), GRID_Y + Math.floor(i / COLS) * (TILE + GAP)];
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  // The tile at game position (x, y), or -1 (for tapping on touch screens).
  AR.selectTileAt = (x, y) => Array.from({ length: AR.PICKER_TILES }, (_, i) => i).find((i) => {
    const [tx, ty] = tileAt(i);
    return inside(x, y, { x: tx, y: ty, w: TILE, h: TILE });
  }) ?? -1;

  // The touch button ('confirm' or 'back') at (x, y), or null.
  AR.selectButtonAt = (x, y) =>
    Object.keys(AR.SELECT_BUTTONS).find((id) => inside(x, y, AR.SELECT_BUTTONS[id])) || null;

  // The ability row at (x, y): { player, row }, or null.
  AR.selectInfoAt = (x, y) => {
    for (const n of [0, 1]) {
      for (let i = 0; i < MAX_ROWS; i++) if (inside(x, y, rowBox(n, i))) return { player: n, row: i };
    }
    return null;
  };

  // The player whose card is at (x, y), or -1.
  AR.selectCardAt = (x, y) => [0, 1].find((n) => inside(x, y, { x: CARD_X[n], y: 20, w: CARD_W, h: 680 })) ?? -1;

  const animalName = (id) => (id === 'random' ? '?' : AR.animalById(id).name);

  AR.createSelectView = function (showcase = AR.createShowcase()) {
    let frame = 0;
    // While "?" is selected the preview flicks through the animals.
    const spinning = () => AR.ROSTER[Math.floor(frame / 6) % AR.ROSTER.length].id;
    const shown = (id) => (id === 'random' ? spinning() : id);

    function drawTile(ctx, i, pickers) {
      const [x, y] = tileAt(i);
      D.panel(ctx, x, y, TILE, TILE);
      if (i === AR.RANDOM_TILE) {
        D.text(ctx, '?', x + TILE / 2, y + 88, { size: 80, fill: '#5ad8ff' });
        D.text(ctx, 'Random', x + TILE / 2, y + TILE - 16, { size: 16 });
        return;
      }
      const a = AR.ROSTER[i];
      pickers.forEach((p, n) => {
        if (p.base === a.id) D.panel(ctx, x, y, TILE, TILE, PLAYER_TINTS[n]); // chosen as a body
      });
      showcase.draw(ctx, { base: a.id }, x + TILE / 2, y + TILE - 36, { scale: 0.5 });
      D.text(ctx, a.name, x + TILE / 2, y + TILE - 16, { size: 16 });
    }

    function drawGrid(ctx, pickers) {
      for (let i = 0; i < AR.PICKER_TILES; i++) drawTile(ctx, i, pickers);
      pickers.forEach((p, n) => {
        if (p.step === 'ready') return;
        const [x, y] = tileAt(p.cursor);
        const inset = n * 7; // both cursors stay visible on the same tile
        ctx.lineWidth = 6;
        ctx.strokeStyle = PLAYER_COLORS[n];
        ctx.strokeRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
        D.text(ctx, `${n + 1}P`, n ? x + TILE - 18 : x + 18, y + 24, { size: 17, fill: PLAYER_COLORS[n] });
      });
    }

    // "BODY Pig + FUSION Chicken": what each pick is, side by side.
    function drawRecipe(ctx, x, pick, step) {
      const pure = !pick.extra || pick.extra === pick.base;
      const fusion = step === 'base' ? '...' : pure ? 'same = Purebred' : animalName(pick.extra);
      const halves = [['BODY', animalName(pick.base)], ['FUSION', fusion]];
      halves.forEach(([label, name], i) => {
        const cx = x + 92 + i * 176;
        D.text(ctx, label, cx, 398, { size: 13, fill: DIM });
        D.text(ctx, name, cx, 422, { size: 18 });
      });
      D.text(ctx, '+', x + CARD_W / 2, 418, { size: 24, fill: DIM });
    }

    function drawDetails(ctx, f, x, n, { keys, touch, info }) {
      const cpu = keys === null;
      STATS.forEach(([label, value, max], i) => {
        const y = 436 + i * 21;
        D.text(ctx, label, x + 24, y + 12, { size: 15, align: 'left' });
        D.bar(ctx, x + 110, y, CARD_W - 140, 12, Math.min(1, value(f) / max), { fill: PLAYER_COLORS[n] });
      });
      AR.describeFighter(f).forEach((row, i) => {
        const y = ROW_Y + i * ROW_GAP;
        if (info === i) { const r = rowBox(n, i); D.panel(ctx, r.x, r.y, r.w, r.h, 'rgba(90, 216, 255, 0.3)'); }
        D.text(ctx, row.kind, x + 24, y, { size: 12, align: 'left', fill: KIND_COLORS[row.kind] });
        const key = row.slot && !cpu ? `${AR.controlLabel(keys, row.slot, touch)}  ` : '';
        D.text(ctx, key + row.name, x + 110, y, { size: touch ? 17 : 15, align: 'left' });
      });
      const how = touch ? 'Tap a line to see what it does'
        : cpu ? 'Click a line to see what it does' : `Click a line or press ${AR.keyLabel(keys, 'special1')} for details`;
      D.text(ctx, how, x + CARD_W / 2, 688, { size: 13, fill: DIM });
    }

    // The details of one ability, over the fighter picture.
    function drawInfo(ctx, row, x, { keys, touch }) {
      const cpu = keys === null;
      const cx = x + CARD_W / 2;
      D.panel(ctx, x + 12, INFO.y, CARD_W - 24, INFO.h, '#1d0a10');
      D.text(ctx, row.kind, cx, INFO.y + 28, { size: 15, fill: KIND_COLORS[row.kind] });
      D.text(ctx, row.name, cx, INFO.y + 60, { size: 26 });
      const lines = [...row.facts, AR.ABILITY_KINDS[row.kind]].flatMap((t) => D.wrap(t, 34));
      lines.slice(0, 7).forEach((line, i) => D.text(ctx, line, cx, INFO.y + 92 + i * 22, { size: 16 }));
      D.text(ctx, touch ? 'Tap again to close'
        : cpu ? 'Click again to close' : `Click to close   ${AR.keyLabel(keys, 'special1')}: next`, cx, INFO.y + INFO.h - 12,
        { size: 13, fill: DIM });
    }

    // Who a card belongs to: its title, whose keys it shows (null: none) and
    // what it says while that player is still choosing.
    function owner(n, { cpuLevel, online }) {
      if (online) {
        const mine = n === online.me;
        return { title: mine ? 'YOU' : 'FRIEND', keys: mine ? 0 : null, waiting: mine ? null : 'Choosing...' };
      }
      if (n === 1 && cpuLevel) return { title: `CPU (${cpuLevel})`, keys: null, waiting: 'Picks after you' };
      return { title: `PLAYER ${n + 1}`, keys: n, waiting: null };
    }

    function drawCard(ctx, p, n, blink, opts) {
      const { touch, info } = opts;
      const who = owner(n, opts);
      const x = CARD_X[n];
      const cx = x + CARD_W / 2;
      D.panel(ctx, x, 20, CARD_W, 680);
      D.text(ctx, who.title, cx, 52, { size: 22, fill: PLAYER_COLORS[n] });

      const [small, big] = who.waiting && p.step !== 'ready' ? ['', who.waiting] : STEPS[p.step];
      D.text(ctx, small, cx, 84, { size: 16, fill: DIM });
      if (p.step !== 'ready' || blink) D.text(ctx, big, cx, 116, { size: 28, fill: PLAYER_COLORS[n] });

      const pick = p.preview();
      const f = showcase.draw(ctx, { base: shown(pick.base), extra: pick.extra && shown(pick.extra) }, cx, 330,
        { facing: n ? -1 : 1 });
      const mystery = pick.base === 'random' || pick.extra === 'random';
      D.text(ctx, mystery ? '???' : f.name, cx, 372, { size: 30 });
      drawRecipe(ctx, x, pick, p.step);
      if (mystery) {
        D.text(ctx, 'A random animal is picked', cx, 500, { size: 18 });
        D.text(ctx, 'when you confirm.', cx, 526, { size: 18 });
      } else {
        drawDetails(ctx, f, x, n, { keys: who.keys, touch, info: info[n] });
        const row = info[n] === null ? null : AR.describeFighter(f)[info[n]];
        if (row) drawInfo(ctx, row, x, { keys: who.keys, touch });
      }
    }

    function drawButton(ctx, r, label, enabled) {
      D.panel(ctx, r.x, r.y, r.w, r.h, enabled ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.72)');
      D.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 8, { size: 22, fill: enabled ? undefined : DIM });
    }

    function drawGuide(ctx, countdown, p1, { cpuLevel, online, touch }) {
      const g = GUIDE;
      D.panel(ctx, g.x, g.y, g.w, g.h);
      if (countdown !== null) {
        D.text(ctx, 'GET READY!', W / 2, g.y + g.h / 2 + 20, { size: 56 });
        return;
      }
      D.text(ctx, 'HOW FUSION WORKS', W / 2, g.y + 30, { size: 20, fill: '#5ad8ff' });
      HOW_FUSION_WORKS.forEach((line, i) => D.text(ctx, line, W / 2, g.y + 56 + i * 24, { size: 16 }));
      if (touch) {
        const { confirm, back } = AR.SELECT_BUTTONS;
        drawButton(ctx, confirm, CONFIRM_LABELS[p1.step], p1.step !== 'ready');
        drawButton(ctx, back, 'BACK', true);
        return;
      }
      (cpuLevel || online ? [0] : [0, 1]).forEach((n) => D.text(ctx,
        `${online ? 'You' : `P${n + 1}`}: ${n ? 'arrows' : 'W A S D'} select   ${AR.keyLabel(n, 'light')} confirm   ${AR.keyLabel(n, 'heavy')} back   ${AR.keyLabel(n, 'special1')} info`,
        W / 2, g.y + 168 + n * 24, { size: 15, fill: PLAYER_COLORS[online ? online.me : n] }));
    }

    return {
      tick() { frame++; showcase.tick(); },
      // cpuLevel: the CPU difficulty name when player 2 is the CPU, else null.
      // online: { me } in an online room (cards say YOU / FRIEND), else null.
      // touch: touch controls are showing (touch buttons and hints instead of keys).
      // info: per player, the ability row whose details are open (or null).
      draw(ctx, pickers, countdown, blinkFrame, { cpuLevel = null, online = null, touch = false, info = [null, null] } = {}) {
        const opts = { cpuLevel, online, touch, info };
        D.text(ctx, 'CHOOSE YOUR ANIMALS', W / 2, 48, { size: 28 });
        drawGrid(ctx, pickers);
        pickers.forEach((p, n) => drawCard(ctx, p, n, blinkFrame % 40 < 28, opts));
        drawGuide(ctx, countdown, pickers[online ? online.me : 0], opts); // the touch buttons act for this player
      },
    };
  };
})(window.AR = window.AR || {});
