// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Select screen (vs CPU, Training and Arcade): the player picks a body animal, then an
// animal to fuse in. Vs CPU (or the Training dummy), the CPU picks at random once the player is ready;
// in Arcade the rivals come later (js/scenes/arcade.js), so only the player picks.
// When both are ready, a short "GET READY!" and the fight starts.
// Each card can show the details of one ability (special 1 key, or tap/click it).
// Player 1 picks a colour skin for their body animal with the special 2 key
// (or by tapping the colour line); only unlocked skins come up.
// args.picks (optional): last match's choices, so cursors start on them.
(function (AR) {
  'use strict';

  const COUNTDOWN = 45;
  const DEFAULT_STARTS = ['pig', 'lion'];
  const STEPS = ['base', 'extra', 'ready'];

  AR.SCENES.select = function (director, { picks } = {}) {
    const { settings } = director.env;
    const pickers = [0, 1].map((n) => AR.createPicker({
      start: picks ? picks[n].base : DEFAULT_STARTS[n],
      rand: director.env.rand, // for the "?" tile
    }));
    const arcade = settings.mode === 'arcade';
    const training = settings.mode === 'training';
    const cpuPicker = arcade ? null : AR.createCpuPicker(pickers[1], director.env.rand);
    const view = AR.createSelectView();
    let countdown = null;
    const info = AR.createAbilityInfo(pickers, director.emit); // ability details on the cards
    let frame = 0;
    const progress = AR.progressFor(director.env);
    let skin = picks?.[0]?.skin || 'classic'; // player 1's colour skin (used only if unlocked)
    let scroll = AR.selectFollow(0, pickers[0].group, pickers[0].cursor); // the animal list: player 1's cursor in view

    // Runs a picker action and reports what changed, for sound:
    // a pick (step forward), an undo (step back) or a cursor move.
    // When player 1's cursor moves, the list scrolls to keep it in view.
    function watch(p, action) {
      const [step, cursor, group] = [STEPS.indexOf(p.step), p.cursor, p.group];
      const result = action();
      const now = STEPS.indexOf(p.step);
      const moved = p.cursor !== cursor || p.group !== group;
      if (moved && p === pickers[0]) scroll = AR.selectFollow(scroll, p.group, p.cursor);
      if (now > step) director.emit('menuPick');
      else if (now < step || result === 'back') director.emit('menuBack');
      else if (moved) director.emit('menuMove');
      return result;
    }

    // Player 1's body animal on show, if it's a real one (not "?").
    const bodyShown = () => {
      const id = pickers[0].preview().base;
      return AR.animalById(id) ? id : null;
    };
    const skinNow = () => (bodyShown() ? AR.usableSkin(progress, bodyShown(), skin) : 'classic');

    // The next unlocked skin for the body on show.
    function nextSkin() {
      const id = bodyShown();
      if (!id) return;
      const list = AR.unlockedSkins(progress, id);
      if (list.length < 2) return;
      skin = list[(list.indexOf(skinNow()) + 1) % list.length];
      director.emit('menuMove');
    }

    // What the colour line on player 1's card says.
    function skinLine() {
      const id = bodyShown();
      if (!id) return null;
      return { name: AR.skinById(skinNow()).name, have: AR.unlockedSkins(progress, id).length, total: AR.SKINS.length };
    }

    const myPick = () => ({ ...pickers[0].preview(), skin: skinNow() });

    return {
      pickers,
      get skin() { return skinNow(); },
      info: info.open,
      get listScroll() { return scroll; }, // how far the animal list is scrolled
      // Drag or mouse wheel: scroll the animal list.
      scroll(dy) { scroll = AR.clampSelectScroll(scroll + dy); },
      update(inputs) {
        frame++;
        view.tick();
        const { pressed } = inputs[0];
        if (pressed.special1) info.next(0);
        if (pressed.special2 && countdown === null) nextSkin();
        if (watch(pickers[0], () => pickers[0].handle(pressed)) === 'back') return director.go('title');
        if (cpuPicker) watch(pickers[1], () => cpuPicker.update(pickers[0].step === 'ready'));
        info.refresh(); // a different fighter on a card: its old details no longer apply
        const ready = arcade ? pickers[0].step === 'ready' : pickers.every((p) => p.step === 'ready');
        countdown = !ready ? null : countdown === null ? COUNTDOWN : countdown - 1;
        if (countdown !== 0) return;
        if (arcade) {
          director.go('arcade', { run: AR.createArcadeRun({ pick: myPick(), rand: director.env.rand }) });
        } else {
          director.go('fight', { picks: [myPick(), pickers[1].preview()], training });
        }
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        view.draw(ctx, pickers, countdown, frame, {
          cpuLevel: AR.CPU_LEVELS[settings.level].name,
          dummy: training,
          skins: [skinNow(), 'classic'],
          skinLine: skinLine(),
          touch: Boolean(director.env.touch?.active),
          arcade,
          info: info.open,
          scroll,
        });
      },
      // Touch or mouse (player 1): tap a tile to select it, tap it again or
      // CONFIRM to confirm; BACK undoes. Tapping an ability shows its details.
      tap(x, y) {
        if (countdown === null && AR.math.inside(x, y, AR.selectSkinBox(0))) return nextSkin();
        const onRivalCard = arcade && AR.selectCardAt(x, y) === 1; // Arcade: that card has no abilities yet
        if (!onRivalCard && info.tap(x, y)) return;
        const button = AR.selectButtonAt(x, y);
        if (button === 'confirm') return watch(pickers[0], pickers[0].confirm);
        if (button === 'back') return this.escape();
        const tile = AR.selectTileAt(x, y, scroll);
        if (tile) watch(pickers[0], () => pickers[0].tapTile(tile.index, tile.group));
      },
      // Esc / BACK: undo player 1's last pick, or leave when there is none.
      escape() {
        director.emit('menuBack');
        if (pickers[0].step === 'base') director.go('title');
        else pickers[0].handle({ heavy: true });
      },
    };
  };
})(window.AR = window.AR || {});
