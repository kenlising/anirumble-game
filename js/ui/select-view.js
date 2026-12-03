// Draws the select screen: the animal grid with both players' cursors in the
// middle, and a card per player showing their fighter, stats and skills.
(function (AR) {
  'use strict';

  const { WIDTH: W } = AR.config;
  const D = AR.draw;
  const COLS = AR.PICKER_COLS;
  const TILE = 105;
  const GAP = 12;
  const GRID_X = (W - (COLS * TILE + (COLS - 1) * GAP)) / 2;
  const GRID_Y = 100;
  const CARD_W = 360;
  const CARD_X = [30, W - 30 - CARD_W];
  const { PLAYER_COLORS } = AR.config;
  const PLAYER_TINTS = ['rgba(255, 107, 90, 0.35)', 'rgba(90, 180, 255, 0.35)'];
  const STATS = [['Health', (f) => f.maxHp, 170], ['Power', (f) => f.stats.power, 1.4],
    ['Speed', (f) => f.stats.speed, 7], ['Jump', (f) => f.stats.jump, 25]];
  const PROMPTS = { base: 'Pick your body animal', extra: 'Pick an animal to fuse in', ready: 'READY!' };
  const HOW_TO = ['1st pick: the body animal', '2nd pick: fuse in its powers', 'Same animal twice: Purebred'];

  // The animal tile at game position (x, y), or -1 (for tapping on touch screens).
  AR.selectTileAt = (x, y) => AR.ROSTER.findIndex((a, i) => {
    const [tx, ty] = tileAt(i);
    return x >= tx && x <= tx + TILE && y >= ty && y <= ty + TILE;
  });

  const tileAt = (i) => [GRID_X + (i % COLS) * (TILE + GAP), GRID_Y + Math.floor(i / COLS) * (TILE + GAP)];
  const animalName = (id) => AR.animalById(id).name;

  AR.createSelectView = function (showcase = AR.createShowcase()) {
    function drawGrid(ctx, pickers) {
      AR.ROSTER.forEach((a, i) => {
        const [x, y] = tileAt(i);
        D.panel(ctx, x, y, TILE, TILE);
        pickers.forEach((p, n) => {
          if (p.base === a.id) D.panel(ctx, x, y, TILE, TILE, PLAYER_TINTS[n]);
        });
        showcase.draw(ctx, { base: a.id }, x + TILE / 2, y + TILE - 30, { scale: 0.42 });
        D.text(ctx, a.name, x + TILE / 2, y + TILE - 12, { size: 14 });
      });
      pickers.forEach((p, n) => {
        if (p.step === 'ready') return;
        const [x, y] = tileAt(p.cursor);
        const inset = n * 7; // both cursors stay visible on the same tile
        ctx.lineWidth = 5;
        ctx.strokeStyle = PLAYER_COLORS[n];
        ctx.strokeRect(x + inset, y + inset, TILE - inset * 2, TILE - inset * 2);
        D.text(ctx, `${n + 1}P`, n ? x + TILE - 14 : x + 14, y + 22, { size: 16, fill: PLAYER_COLORS[n] });
      });
    }

    function drawCard(ctx, p, n, blink, { cpuLevel, touch }) {
      const cpu = n === 1 && cpuLevel;
      const keyed = (slot, text) => (cpu ? text : `${AR.controlLabel(n, slot, touch)}  ${text}`);
      const x = CARD_X[n];
      const cx = x + CARD_W / 2;
      const left = { size: 15, align: 'left' };
      D.panel(ctx, x, 20, CARD_W, 680);
      D.text(ctx, cpu ? `CPU (${cpuLevel})` : `PLAYER ${n + 1}`, cx, 56, { size: 22, fill: PLAYER_COLORS[n] });

      const pick = p.preview();
      const f = showcase.draw(ctx, pick, cx, 270, { facing: n ? -1 : 1 });
      D.text(ctx, f.name, cx, 318, { size: 30 });
      D.text(ctx, pick.extra && pick.extra !== pick.base
        ? `${animalName(pick.base)} + ${animalName(pick.extra)}` : `${animalName(pick.base)} (Purebred)`, cx, 344, { size: 15 });

      STATS.forEach(([label, value, max], i) => {
        const y = 366 + i * 24;
        D.text(ctx, label, x + 24, y + 13, left);
        D.bar(ctx, x + 110, y, CARD_W - 140, 14, Math.min(1, value(f) / max), { fill: PLAYER_COLORS[n] });
      });

      const skills = ['special1', 'special2'].filter((s) => f.skills[s])
        .map((s) => keyed(s, AR.SPECIALS[f.skills[s]].name));
      skills.push(keyed('ultimate', `${f.ultimate.name}  (ultimate)`));
      skills.forEach((line, i) => D.text(ctx, line, x + 24, 488 + i * 26, { ...left, size: touch ? 18 : 15 }));
      // Phones: trait names only, larger (the full text would be too small to read).
      f.traits.forEach((t, i) => D.text(ctx, touch ? t.name : `${t.name}: ${t.desc}`, x + 24, 572 + i * (touch ? 26 : 22),
        { ...left, size: touch ? 18 : 13, fill: '#f6d9a0' }));

      const prompt = cpu && p.step !== 'ready' ? 'Picks after you' : PROMPTS[p.step];
      if (p.step !== 'ready' || blink) D.text(ctx, prompt, cx, 672, { size: 22, fill: PLAYER_COLORS[n] });
    }

    function drawMiddle(ctx, countdown, { cpuLevel, touch }) {
      const y = GRID_Y + 2 * (TILE + GAP) + 20;
      D.panel(ctx, GRID_X, y, W - GRID_X * 2, 700 - y);
      if (countdown !== null) {
        D.text(ctx, 'GET READY!', W / 2, y + 150, { size: 56 });
        return;
      }
      HOW_TO.forEach((line, i) => D.text(ctx, line, W / 2, y + 44 + i * 32, { size: 20 }));
      if (touch) {
        D.text(ctx, 'Tap an animal to pick it     BACK: undo', W / 2, y + 185, { size: 22, fill: PLAYER_COLORS[0] });
        return;
      }
      (cpuLevel ? [0] : [0, 1]).forEach((n) => D.text(ctx,
        `P${n + 1}: ${n ? 'arrows' : 'W A S D'} move   ${AR.keyLabel(n, 'light')} choose   ${AR.keyLabel(n, 'heavy')} back`,
        W / 2, y + 170 + n * 30, { size: 16, fill: PLAYER_COLORS[n] }));
      D.text(ctx, 'Esc: title screen', W / 2, y + 240, { size: 14, fill: '#c9b8a8' });
    }

    return {
      tick: showcase.tick,
      // cpuLevel: the CPU difficulty name when player 2 is the CPU, else null.
      // touch: touch controls are showing (touch hints instead of keys).
      draw(ctx, pickers, countdown, frame, { cpuLevel = null, touch = false } = {}) {
        const opts = { cpuLevel, touch };
        D.text(ctx, 'CHOOSE YOUR ANIMALS', W / 2, 72, { size: 32 });
        drawGrid(ctx, pickers);
        pickers.forEach((p, n) => drawCard(ctx, p, n, frame % 40 < 28, opts));
        drawMiddle(ctx, countdown, opts);
      },
    };
  };
})(window.AR = window.AR || {});
