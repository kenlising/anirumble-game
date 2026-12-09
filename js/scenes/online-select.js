// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Online select screen: each player picks on their own device, with their own
// controls (player 1's keys, or touch); the friend's choices arrive over the
// connection and show on their card. Each player picks a colour skin for their
// body (special 2 key, or tap the colour line) from the skins unlocked on their
// own device; the friend sees it. When both are ready, the host starts the
// fight and tells the guest which fight, with which animals (and colours), what
// delay, and which stage (the host's title-screen choice).
// args: session (the room), picks (last fight's choices), fight (fights so far).
(function (AR) {
  'use strict';

  const COUNTDOWN = 45;
  const STEPS = ['base', 'extra', 'ready'];
  const DEFAULT_STARTS = ['pig', 'lion'];
  const GUESS_RTT = 120; // ms, until the connection delay has been measured

  AR.SCENES.onlineSelect = function (director, { session, picks = null, fight = 0 }) {
    const me = session.me;
    const pickers = [0, 1].map((n) => AR.createPicker({
      start: picks ? picks[n].base : DEFAULT_STARTS[n],
      rand: director.env.rand,
    }));
    const mine = pickers[me];
    const friend = pickers[1 - me];
    const skins = AR.createSkinChooser(AR.progressFor(director.env), mine, picks?.[me]?.skin);
    let friendSkin = picks?.[1 - me]?.skin || 'classic';
    const view = AR.createSelectView();
    const info = AR.createAbilityInfo(pickers, director.emit); // ability details on the cards
    let sent = '';
    let countdown = null;
    let frame = 0;
    let scroll = AR.selectFollow(0, mine.group, mine.cursor); // the animal list: our cursor in view

    const state = (p) => ({ group: p.group, cursor: p.cursor, step: p.step, base: p.base, extra: p.extra });
    const shared = () => ({ ...state(mine), skin: skins.now() });
    // Each card's colour: ours, and the friend's (shown only on a real animal).
    const cardSkins = () => {
      const out = ['classic', 'classic'];
      out[me] = skins.now();
      out[1 - me] = AR.animalById(friend.preview().base) ? friendSkin : 'classic';
      return out;
    };

    // Tell the friend about our picker whenever it changes.
    function share() {
      const now = JSON.stringify(shared());
      if (now !== sent) {
        sent = now;
        session.send('sel', shared());
      }
    }

    const nextSkin = () => { if (skins.next()) director.emit('menuMove'); };

    function act(action) {
      const before = STEPS.indexOf(mine.step);
      const { cursor, group } = mine;
      const result = action();
      const after = STEPS.indexOf(mine.step);
      const moved = mine.cursor !== cursor || mine.group !== group;
      if (moved) scroll = AR.selectFollow(scroll, mine.group, mine.cursor);
      if (after > before) director.emit('menuPick');
      else if (after < before || result === 'back') director.emit('menuBack');
      else if (moved) director.emit('menuMove');
      if (result === 'back') leave();
      return result;
    }

    function leave(reason = '') {
      session.leave();
      director.go('online', { reason });
    }

    function startFight(number, delay, chosen, stage) {
      director.go('fight', { picks: chosen, online: { session, fight: number, delay, stage } });
    }

    // The host starts the fight once both are ready (after a short countdown).
    function hostStart() {
      const real = (id) => AR.ROSTER.some((x) => x.id === id);
      const ready = pickers.every((p) => p.step === 'ready' && real(p.base) && (p.extra === null || real(p.extra)));
      countdown = !ready ? null : countdown === null ? COUNTDOWN : countdown - 1;
      if (countdown !== 0) return;
      const colours = cardSkins();
      const chosen = pickers.map((p, n) => ({ base: p.base, extra: p.extra, skin: colours[n] }));
      const delay = AR.lockstepDelay(session.rtt ?? GUESS_RTT);
      const stage = AR.pickStage(director.env.settings?.stage ?? 'random');
      session.send('go', { s: fight + 1, delay, picks: chosen, stage });
      startFight(fight + 1, delay, chosen, stage);
    }

    return {
      pickers,
      info: info.open,
      get listScroll() { return scroll; }, // how far the animal list is scrolled
      // Drag or mouse wheel: scroll the animal list.
      scroll(dy) { scroll = AR.clampSelectScroll(scroll + dy); },
      update(inputs) {
        frame++;
        view.tick();
        session.tick();
        if (session.status === 'closed') return director.go('online', { reason: session.reason });

        for (const m of session.take((msg) => msg.t === 'sel' || msg.t === 'go')) {
          if (m.t === 'sel') { Object.assign(friend, state(m)); friendSkin = m.skin; }
          else if (me === 1 && m.s === fight + 1) return startFight(m.s, m.delay, m.picks, m.stage);
        }
        if (inputs[0].pressed.special1) info.next(me);
        if (inputs[0].pressed.special2 && countdown === null) nextSkin();
        if (act(() => mine.handle(inputs[0].pressed)) === 'back') return;
        info.refresh();
        share();
        if (me === 0) hostStart();
        else countdown = pickers.every((p) => p.step === 'ready') ? 1 : null; // shows GET READY
      },
      draw(ctx) {
        director.env.arena.draw(ctx);
        view.draw(ctx, pickers, countdown, frame, {
          online: { me }, info: info.open, touch: Boolean(director.env.touch?.active), scroll,
          skins: cardSkins(), skinLine: skins.line(), skinCard: me,
        });
      },
      // Touch: tiles and the CONFIRM / BACK buttons work for this player;
      // ability lines on either card open their details.
      tap(x, y) {
        if (countdown === null && AR.math.inside(x, y, AR.selectSkinBox(me))) return nextSkin();
        if (info.tap(x, y)) return;
        const button = AR.selectButtonAt(x, y);
        if (button === 'confirm') return act(mine.confirm);
        if (button === 'back') return this.escape();
        const tile = AR.selectTileAt(x, y, scroll);
        if (tile) act(() => mine.tapTile(tile.index, tile.group));
      },
      // Esc / BACK: undo the last pick, or leave the room.
      escape() {
        if (mine.step === 'base') {
          director.emit('menuBack');
          return leave('You left the room.');
        }
        act(() => mine.handle({ heavy: true }));
      },
    };
  };
})(window.AR = window.AR || {});
