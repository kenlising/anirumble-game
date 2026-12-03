// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Fight screen: runs a match between the two picked fighters. How the two
// players' buttons arrive depends on the mode:
//   local  - both on this device (keyboard / touch), or player 2 is the CPU
//   online - the friend's buttons come over the connection (js/net/online-play.js)
// After the match: punch = rematch (handled by the match), kick = back to the
// select screen. Esc / BACK opens the pause menu with both move lists. Offline
// it pauses the fight (also automatic when the page is hidden); online the
// fight keeps going, since the friend is still playing.
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const D = AR.draw;
  const PAUSE_Y = 300;   // first pause menu row
  const PAUSE_GAP = 60;
  // Move lists left and right of the pause menu, below the health bars.
  const MOVE_LISTS = [{ x: 16, y: 200, w: 380, h: 505 }, { x: W - 396, y: 200, w: 380, h: 505 }];
  AR.PAUSE_MOVE_LISTS = MOVE_LISTS;

  // Both players on this device; player 2 may be the CPU.
  function localMode(director, match, picks) {
    const { env } = director;
    const level = env.settings.mode === 'cpu' ? env.settings.level : null;
    const cpu = level && AR.createController(AR.createCpu({
      self: match.fighters[1], foe: match.fighters[0], battle: match.battle, level, rand: env.rand,
    }));
    if (cpu) match.battle.tags[1].text = 'CPU';
    return {
      pauseItems: [{ id: 'resume', label: 'Resume' }, { id: 'select', label: 'Change animals' },
        { id: 'title', label: 'Title screen' }],
      pauseStops: true,
      keys: [0, cpu ? null : 1],
      tags: ['', cpu ? '(CPU)' : ''],
      note: level && `vs CPU (${AR.CPU_LEVELS[level].name})`,
      menuPlayers: (inputs) => (cpu ? inputs.slice(0, 1) : inputs),
      // The CPU only plays during the fight itself, so it never presses rematch.
      frame: (inputs) => (cpu ? [inputs[0], match.phase === 'fight' ? cpu.poll() : AR.NO_INPUT] : inputs),
      played() {},
      problem: () => null,
      waiting: () => false,
      toSelect: () => director.go('select', { picks }),
      leave: () => director.go('title'),
    };
  }

  AR.SCENES.fight = function (director, { picks, online = null }) {
    const { env } = director;
    const fighters = picks.map((p) => AR.buildFighter(p));
    const match = AR.createMatch({ fighters, events: env.events });
    const mode = online ? AR.createOnlinePlay(director, match, picks, online) : localMode(director, match, picks);
    let paused = null; // the pause menu while open

    function pause() {
      if (paused || (match.phase === 'over' && mode.pauseStops) || mode.problem()) return;
      paused = AR.createListMenu(mode.pauseItems);
      director.emit('pause');
    }

    function choose(id) {
      if (!id) return;
      director.emit(id === 'resume' || id === 'back' ? 'menuBack' : 'menuPick');
      if (id === 'resume' || id === 'back') paused = null;
      else if (id === 'select') mode.toSelect();
      else mode.leave();
    }

    function drawPause(ctx) {
      ctx.fillStyle = 'rgba(26, 18, 32, 0.6)';
      ctx.fillRect(0, 0, W, H);
      fighters.forEach((f, n) => AR.drawMoveList(ctx, f, MOVE_LISTS[n], {
        keys: mode.keys[n], tag: mode.tags[n], touch: Boolean(env.touch?.active), color: AR.config.PLAYER_COLORS[n],
      }));
      D.panel(ctx, W / 2 - 230, PAUSE_Y - 130, 460, 330);
      D.text(ctx, mode.pauseStops ? 'PAUSED' : 'MENU', W / 2, PAUSE_Y - 60, { size: 56 });
      mode.pauseItems.forEach((item, i) => {
        const on = i === paused.row;
        D.text(ctx, on ? `>  ${item.label}  <` : item.label, W / 2, PAUSE_Y + 20 + i * PAUSE_GAP,
          { size: 30, fill: on ? '#5ad8ff' : undefined });
      });
    }

    // A full-screen message (online problems), e.g. "Your friend left".
    function drawProblem(ctx, text) {
      ctx.fillStyle = 'rgba(26, 18, 32, 0.75)';
      ctx.fillRect(0, 0, W, H);
      D.text(ctx, text, W / 2, H / 2 - 10, { size: 36 });
      D.text(ctx, 'Press any button to go back', W / 2, H / 2 + 45, { size: 22, fill: '#f6d9a0' });
    }

    return {
      match,
      get paused() { return Boolean(paused); },
      get usesPad() { return !paused && !mode.problem(); }, // menus are tapped instead
      update(inputs) {
        if (mode.problem()) {
          if (inputs.some((i) => Object.values(i.pressed).some(Boolean))) mode.leave();
          return;
        }
        if (paused) {
          for (const { pressed } of mode.menuPlayers(inputs)) {
            const row = paused.row;
            choose(paused.handle(pressed));
            if (paused && paused.row !== row) director.emit('menuMove');
            if (!paused) break;
          }
          if (mode.pauseStops || !paused) return;
          inputs = [AR.NO_INPUT, ...inputs.slice(1)]; // online: our fighter stands still while the menu is open
        }
        const both = mode.frame(inputs);
        if (!both) return; // waiting for the friend's buttons
        if (match.awaitingChoice() && both.some((i) => i.pressed.heavy)) return mode.toSelect();
        match.update(both);
        mode.played();
      },
      draw(ctx) {
        const s = paused && mode.pauseStops ? 0 : match.battle.shake;
        ctx.save();
        if (s) ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        env.arena.draw(ctx);
        match.battle.draw(ctx, env.showBoxes);
        ctx.restore();
        env.hud.draw(ctx, match, { controls: mode.keys, note: mode.note, touch: Boolean(env.touch?.active) });
        if (mode.waiting()) D.text(ctx, 'Waiting for your friend...', W / 2, H - 110, { size: 26, fill: '#5ad8ff' });
        if (paused) drawPause(ctx);
        const problem = mode.problem();
        if (problem) drawProblem(ctx, problem);
      },
      // Touch: tap a menu row while the menu is open, or anywhere on a problem message.
      tap(x, y) {
        if (mode.problem()) return mode.leave();
        if (!paused || Math.abs(x - W / 2) > 230) return;
        choose(paused.tapRow(Math.round((y - (PAUSE_Y + 8)) / PAUSE_GAP)));
      },
      // Esc / BACK: open the menu, or close it. After the match it goes
      // straight back to the select screen.
      escape() {
        if (mode.problem()) return mode.leave();
        if (match.phase === 'over' && mode.pauseStops) return mode.toSelect();
        if (paused) choose('resume');
        else pause();
      },
      pause,
    };
  };
})(window.AR = window.AR || {});
