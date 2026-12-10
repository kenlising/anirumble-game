// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Draws the select screen: a scrolling list of every animal, in a section per
// group (each with its "?" random tile), a "how fusion works" guide in the middle,
// and a card per player showing their
// step, fighter, stats and abilities, each labelled SPECIAL / ULTIMATE / TRAIT.
// Tapping (or clicking) an ability, or pressing the special 1 key, opens a
// panel describing it. On touch screens it adds big CONFIRM and BACK buttons.
(function (AR) {
  'use strict';

  const { WIDTH: W, PLAYER_COLORS } = AR.config;
  const D = AR.draw;
  const COLS = AR.PICKER_COLS;
  const TILE = 96;
  const GAP = 8;
  const GRID_X = (W - (COLS * TILE + (COLS - 1) * GAP)) / 2;
  // The list's window on screen; the list scrolls inside it.
  const LIST = Object.freeze({ x: 410, y: 58, w: 460, h: 454 });
  AR.SELECT_LIST = LIST;
  const GUIDE = { x: 410, y: LIST.y + LIST.h + 12, w: 460, h: 700 - (LIST.y + LIST.h) - 12 };
  const HEADING = 34; // height of a section's name above its tiles
  const SECTION_GAP = 10;
  // Where each section starts inside the list (list coordinates: 0 = the top of the list).
  const SECTIONS = [];
  let listHeight = 0;
  for (let g = 0; g < AR.ANIMAL_GROUPS.length; g++) {
    SECTIONS.push({ heading: listHeight, tiles: listHeight + HEADING });
    listHeight += HEADING + Math.ceil(AR.groupTiles(g) / COLS) * (TILE + GAP) - GAP + SECTION_GAP;
  }
  const MAX_SCROLL = Math.max(0, listHeight - LIST.h);
  AR.SELECT_MAX_SCROLL = MAX_SCROLL;
  AR.clampSelectScroll = (s) => Math.min(MAX_SCROLL, Math.max(0, s));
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
  const SKIN_Y = 148; // the colour line, under the step title
  AR.selectSkinBox = (n) => ({ x: CARD_X[n] + 30, y: SKIN_Y - 22, w: CARD_W - 60, h: 30 });

  // Big touch buttons under the guide text.
  const BUTTON_Y = 634;
  AR.SELECT_BUTTONS = Object.freeze({
    confirm: Object.freeze({ x: 425, y: BUTTON_Y, w: 210, h: 60 }),
    back: Object.freeze({ x: 645, y: BUTTON_Y, w: 210, h: 60 }),
  });

  // Tile i of section g: its top in list coordinates, and its place on screen
  // when the list is scrolled down by `scroll`.
  const tileTop = (g, i) => SECTIONS[g].tiles + Math.floor(i / COLS) * (TILE + GAP);
  const tileAt = (g, i, scroll) => [GRID_X + (i % COLS) * (TILE + GAP), LIST.y + tileTop(g, i) - scroll];
  const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  // The tile at game position (x, y) with the list scrolled by `scroll`:
  // { group, index }, or null (also for tiles scrolled out of the window).
  AR.selectTileAt = (x, y, scroll = 0) => {
    if (!inside(x, y, LIST)) return null;
    for (let g = 0; g < AR.ANIMAL_GROUPS.length; g++) {
      for (let i = 0; i < AR.groupTiles(g); i++) {
        const [tx, ty] = tileAt(g, i, scroll);
        if (inside(x, y, { x: tx, y: ty, w: TILE, h: TILE })) return { group: g, index: i };
      }
    }
    return null;
  };

  // The scroll that keeps tile i of section g in view, moving as little as
  // possible (and showing the section's name when it is the first row).
  AR.selectFollow = (scroll, g, i) => {
    const top = tileTop(g, i) - (i < COLS ? HEADING : 6);
    const bottom = tileTop(g, i) + TILE + 6;
    if (top < scroll) return AR.clampSelectScroll(top);
    if (bottom > scroll + LIST.h) return AR.clampSelectScroll(bottom - LIST.h);
    return scroll;
  };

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

  // Where a card's 3D preview goes: around the spot its 2D picture stands (feet at y 330).
  const previewBox = (cx) => ({ x: cx - 130, y: 145, w: 260, h: 220 });
  AR.selectPreviewBox = previewBox;

  AR.createSelectView = function (showcase = AR.createShowcase()) {
    let frame = 0;
    // While "?" is selected the preview flicks through the animals.
    const spinning = () => AR.ROSTER[Math.floor(frame / 6) % AR.ROSTER.length].id;
    const shown = (id) => (id === 'random' ? spinning() : id);

    function drawTile(ctx, g, i, pickers, scroll) {
      const [x, y] = tileAt(g, i, scroll);
      D.panel(ctx, x, y, TILE, TILE);
      if (AR.isRandomTile(g, i)) {
        D.text(ctx, '?', x + TILE / 2, y + 66, { size: 60, fill: '#5ad8ff' });
        D.text(ctx, 'Random', x + TILE / 2, y + TILE - 10, { size: 14 });
        return;
      }
      const group = AR.ANIMAL_GROUPS[g];
      const a = AR.animalById(group.animals[i]);
      pickers.forEach((p, n) => {
        if (p.base === a.id) D.panel(ctx, x, y, TILE, TILE, PLAYER_TINTS[n]); // chosen as a body
      });
      showcase.draw(ctx, { base: a.id }, x + TILE / 2, y + TILE - 26, { scale: 0.38 });
      D.text(ctx, group.labels[a.id] || a.name, x + TILE / 2, y + TILE - 10, { size: 14 });
    }

    // Only rows that show in the window are drawn.
    const showing = (y, h) => y + h >= LIST.y && y <= LIST.y + LIST.h;

    function drawHeading(ctx, g, scroll) {
      const y = LIST.y + SECTIONS[g].heading - scroll;
      if (!showing(y, HEADING)) return;
      D.text(ctx, AR.ANIMAL_GROUPS[g].name, W / 2, y + 24, { size: 17, fill: '#5ad8ff' });
      ctx.fillStyle = 'rgba(90, 216, 255, 0.5)';
      ctx.fillRect(GRID_X, y + 14, 70, 2);
      ctx.fillRect(GRID_X + COLS * (TILE + GAP) - GAP - 70, y + 14, 70, 2);
    }

    // Where the window is in the whole list, at its right edge.
    function drawScrollBar(ctx, scroll) {
      if (!MAX_SCROLL) return;
      const x = LIST.x + LIST.w - 12;
      ctx.fillStyle = 'rgba(43, 15, 21, 0.6)';
      ctx.fillRect(x, LIST.y, 6, LIST.h);
      const h = (LIST.h * LIST.h) / listHeight;
      ctx.fillStyle = '#5ad8ff';
      ctx.fillRect(x, LIST.y + ((LIST.h - h) * scroll) / MAX_SCROLL, 6, h);
    }

    function drawList(ctx, pickers, scroll) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(LIST.x, LIST.y, LIST.w, LIST.h);
      ctx.clip();
      AR.ANIMAL_GROUPS.forEach((_, g) => {
        drawHeading(ctx, g, scroll);
        for (let i = 0; i < AR.groupTiles(g); i++) {
          if (showing(tileAt(g, i, scroll)[1], TILE)) drawTile(ctx, g, i, pickers, scroll);
        }
      });
      pickers.forEach((p, n) => {
        if (p.step === 'ready') return;
        const [x, y] = tileAt(p.group, p.cursor, scroll);
        const inset = n * 6; // both cursors stay visible on the same tile
        ctx.lineWidth = 5;
        ctx.strokeStyle = PLAYER_COLORS[n];
        ctx.strokeRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
        D.text(ctx, `${n + 1}P`, n ? x + TILE - 16 : x + 16, y + 20, { size: 15, fill: PLAYER_COLORS[n] });
      });
      ctx.restore();
      drawScrollBar(ctx, scroll);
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
      STATS.forEach(([label, value, max], i) => {
        const y = 436 + i * 21;
        D.text(ctx, label, x + 24, y + 12, { size: 15, align: 'left' });
        D.bar(ctx, x + 110, y, CARD_W - 140, 12, Math.min(1, value(f) / max), { fill: PLAYER_COLORS[n] });
      });
      AR.describeFighter(f).forEach((row, i) => {
        const y = ROW_Y + i * ROW_GAP;
        if (info === i) { const r = rowBox(n, i); D.panel(ctx, r.x, r.y, r.w, r.h, 'rgba(90, 216, 255, 0.3)'); }
        D.text(ctx, row.kind, x + 24, y, { size: 12, align: 'left', fill: KIND_COLORS[row.kind] });
        const key = row.slot && keys ? `${AR.controlLabel(row.slot, touch)}  ` : '';
        D.text(ctx, key + row.name, x + 110, y, { size: touch ? 17 : 15, align: 'left' });
      });
      const how = touch ? 'Tap a line to see what it does'
        : keys ? `Click a line or press ${AR.keyLabel('special1')} for details` : 'Click a line to see what it does';
      D.text(ctx, how, x + CARD_W / 2, 688, { size: 13, fill: DIM });
    }

    // The details of one ability, over the fighter picture.
    function drawInfo(ctx, row, x, { keys, touch }) {
      const cx = x + CARD_W / 2;
      D.panel(ctx, x + 12, INFO.y, CARD_W - 24, INFO.h, '#1d0a10');
      D.text(ctx, row.kind, cx, INFO.y + 28, { size: 15, fill: KIND_COLORS[row.kind] });
      D.text(ctx, row.name, cx, INFO.y + 60, { size: 26 });
      const lines = [...row.facts, AR.ABILITY_KINDS[row.kind]].flatMap((t) => D.wrap(t, 34));
      lines.slice(0, 7).forEach((line, i) => D.text(ctx, line, cx, INFO.y + 92 + i * 22, { size: 16 }));
      D.text(ctx, touch ? 'Tap again to close'
        : keys ? `Click to close   ${AR.keyLabel('special1')}: next` : 'Click again to close', cx, INFO.y + INFO.h - 12,
        { size: 13, fill: DIM });
    }

    // Who a card belongs to: its title, whose keys it shows (null: none) and
    // what it says while that player is still choosing.
    function owner(n, { cpuLevel, online, dummy }) {
      if (online) {
        const mine = n === online.me;
        return { title: mine ? 'YOU' : 'FRIEND', keys: mine, waiting: mine ? null : 'Choosing...' };
      }
      if (n === 0) return { title: 'YOU', keys: true, waiting: null };
      return { title: dummy ? 'DUMMY' : cpuLevel ? `CPU (${cpuLevel})` : 'CPU', keys: false, waiting: 'Picks after you' };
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
      const showPick = { base: shown(pick.base), extra: pick.extra && shown(pick.extra), skin: opts.skins[n] };
      const facing = n ? -1 : 1;
      // 3D RUMBLE: the fighter's 3D model, turning; otherwise (or until 3D is ready) the 2D picture.
      const f = showcase.fighterFor(showPick);
      if (!opts.preview3d?.draw(ctx, f, previewBox(cx), { facing })) showcase.draw(ctx, showPick, cx, 330, { facing });
      if (n === opts.skinCard && opts.skinLine && info[n] === null) drawSkinLine(ctx, cx, opts.skinLine, { touch, keys: who.keys });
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

    // "< Colour: Golden  3/4 (T) >": the body's colour skin and how many are unlocked.
    function drawSkinLine(ctx, cx, { name, have, total }, { touch, keys }) {
      const key = have > 1 && keys && !touch ? `  (${AR.keyLabel('special2')})` : '';
      const text = `Colour: ${name}  ${have}/${total}${key}`;
      D.text(ctx, have > 1 ? `<  ${text}  >` : text, cx, SKIN_Y, { size: 16, fill: have > 1 ? '#ffd23c' : DIM });
    }

    // Arcade: no CPU pick on this screen, the rivals come later.
    const ARCADE_LINES = ['6 CPU rivals in a row,', 'each one tougher.', '',
      'The last one is a BOSS:', 'more health, harder hits.', '', 'Lose? Continue as often', 'as you like.'];
    function drawArcadeCard(ctx) {
      const x = CARD_X[1];
      const cx = x + CARD_W / 2;
      D.panel(ctx, x, 20, CARD_W, 680);
      D.text(ctx, 'ARCADE', cx, 52, { size: 22, fill: PLAYER_COLORS[1] });
      D.text(ctx, 'Your rivals', cx, 116, { size: 28, fill: PLAYER_COLORS[1] });
      D.text(ctx, '?', cx, 330, { size: 170, fill: DIM });
      ARCADE_LINES.forEach((line, i) => D.text(ctx, line, cx, 430 + i * 30, { size: 19 }));
    }

    function drawButton(ctx, r, label, enabled) {
      D.panel(ctx, r.x, r.y, r.w, r.h, enabled ? 'rgba(90, 216, 255, 0.35)' : 'rgba(43, 15, 21, 0.72)');
      D.text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 8, { size: 22, fill: enabled ? undefined : DIM });
    }

    function drawGuide(ctx, countdown, p1, { online, touch }) {
      const g = GUIDE;
      D.panel(ctx, g.x, g.y, g.w, g.h);
      if (countdown !== null) {
        D.text(ctx, 'GET READY!', W / 2, g.y + g.h / 2 + 20, { size: 56 });
        return;
      }
      D.text(ctx, 'HOW FUSION WORKS', W / 2, g.y + 22, { size: 18, fill: '#5ad8ff' });
      HOW_FUSION_WORKS.forEach((line, i) => D.text(ctx, line, W / 2, g.y + 42 + i * 19, { size: 15 }));
      if (touch) {
        const { confirm, back } = AR.SELECT_BUTTONS;
        drawButton(ctx, confirm, CONFIRM_LABELS[p1.step], p1.step !== 'ready');
        drawButton(ctx, back, 'BACK', true);
        return;
      }
      const fill = PLAYER_COLORS[online ? online.me : 0];
      D.text(ctx, `W A S D or arrows select   ${AR.keyLabel('light')} confirm   ${AR.keyLabel('heavy')} back`,
        W / 2, g.y + 136, { size: 15, fill });
      D.text(ctx, `${AR.keyLabel('special1')} ability info   ${AR.keyLabel('special2')} colour   Mouse wheel scrolls`, W / 2, g.y + 158, { size: 15, fill });
    }

    return {
      tick() { frame++; showcase.tick(); },
      // cpuLevel: the CPU difficulty name (player 2 is the CPU when not online).
      // online: { me } in an online room (cards say YOU / FRIEND), else null.
      // touch: touch controls are showing (touch buttons and hints instead of keys).
      // info: per player, the ability row whose details are open (or null).
      // dummy: Training mode (player 2 is the practice dummy).
      // skins: per player, the colour skin to show. skinLine: player 1's colour
      // line ({ name, have, total }), or null to hide it.
      // arcade: Arcade mode (only the player picks here).
      // scroll: how far the animal list is scrolled down (game pixels).
      // preview3d: draws the 3D preview on the cards (js/render3d/preview-3d.js), or null for 2D.
      draw(ctx, pickers, countdown, blinkFrame,
        { cpuLevel = null, online = null, dummy = false, touch = false, info = [null, null], arcade = false, scroll = 0,
          skins = ['classic', 'classic'], skinLine = null, skinCard = 0, preview3d = null } = {}) {
        const opts = { cpuLevel, online, dummy, touch, info, skins, skinLine, skinCard, preview3d };
        D.text(ctx, 'CHOOSE YOUR ANIMALS', W / 2, 44, { size: 26 });
        drawList(ctx, arcade ? pickers.slice(0, 1) : pickers, AR.clampSelectScroll(scroll));
        pickers.forEach((p, n) => (arcade && n === 1 ? drawArcadeCard(ctx) : drawCard(ctx, p, n, blinkFrame % 40 < 28, opts)));
        drawGuide(ctx, countdown, pickers[online ? online.me : 0], opts); // the touch buttons act for this player
      },
    };
  };
})(window.AR = window.AR || {});
