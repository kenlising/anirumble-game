// Fight screen: runs a match between the two picked fighters. Against the CPU,
// player 2's buttons come from the CPU instead of the keyboard.
// After the match: punch = rematch (handled by the match), kick = back to the
// select screen. Esc / BACK pauses (also automatic when the page is hidden).
(function (AR) {
  'use strict';

  const { WIDTH: W, HEIGHT: H } = AR.config;
  const D = AR.draw;
  const PAUSE_ITEMS = Object.freeze([
    { id: 'resume', label: 'Resume' },
    { id: 'select', label: 'Change animals' },
    { id: 'title', label: 'Title screen' },
  ]);
  const PAUSE_Y = 300;   // first pause menu row
  const PAUSE_GAP = 60;

  AR.SCENES.fight = function (director, { picks }) {
    const { env } = director;
    const fighters = picks.map((p) => AR.buildFighter(p));
    const match = AR.createMatch({ fighters, events: env.events });
    const level = env.settings.mode === 'cpu' ? env.settings.level : null;
    const cpu = level && AR.createController(AR.createCpu({
      self: fighters[1], foe: fighters[0], battle: match.battle, level, rand: env.rand,
    }));
    if (cpu) match.battle.tags[1].text = 'CPU';
    const toSelect = () => director.go('select', { picks });
    let paused = null; // the pause menu while paused

    // The CPU only plays during the fight itself, so it never presses rematch.
    const cpuInput = () => (match.phase === 'fight' ? cpu.poll() : AR.NO_INPUT);

    function pause() {
      if (paused || match.phase === 'over') return;
      paused = AR.createListMenu(PAUSE_ITEMS);
      director.emit('pause');
    }

    function choose(id) {
      if (!id) return;
      director.emit(id === 'resume' || id === 'back' ? 'menuBack' : 'menuPick');
      if (id === 'resume' || id === 'back') paused = null;
      else if (id === 'select') toSelect();
      else director.go('title');
    }

    function drawPause(ctx) {
      ctx.fillStyle = 'rgba(26, 18, 32, 0.6)';
      ctx.fillRect(0, 0, W, H);
      D.panel(ctx, W / 2 - 230, PAUSE_Y - 130, 460, 330);
      D.text(ctx, 'PAUSED', W / 2, PAUSE_Y - 60, { size: 56 });
      PAUSE_ITEMS.forEach((item, i) => {
        const on = i === paused.row;
        D.text(ctx, on ? `>  ${item.label}  <` : item.label, W / 2, PAUSE_Y + 20 + i * PAUSE_GAP,
          { size: 30, fill: on ? '#5ad8ff' : undefined });
      });
    }

    return {
      match,
      get paused() { return Boolean(paused); },
      get usesPad() { return !paused; }, // the pause menu is tapped instead
      update(inputs) {
        const people = cpu ? inputs.slice(0, 1) : inputs;
        if (paused) {
          for (const { pressed } of people) {
            const row = paused.row;
            choose(paused.handle(pressed));
            if (paused && paused.row !== row) director.emit('menuMove');
            if (!paused) break;
          }
          return;
        }
        if (match.awaitingChoice() && people.some((i) => i.pressed.heavy)) return toSelect();
        match.update(cpu ? [inputs[0], cpuInput()] : inputs);
      },
      draw(ctx) {
        const s = paused ? 0 : match.battle.shake;
        ctx.save();
        if (s) ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        env.arena.draw(ctx);
        match.battle.draw(ctx, env.showBoxes);
        ctx.restore();
        env.hud.draw(ctx, match, {
          cpuLevel: level && AR.CPU_LEVELS[level].name,
          touch: Boolean(env.touch?.active),
        });
        if (paused) drawPause(ctx);
      },
      // Touch while paused: tap a menu row.
      tap(x, y) {
        if (!paused || Math.abs(x - W / 2) > 230) return;
        choose(paused.tapRow(Math.round((y - (PAUSE_Y + 8)) / PAUSE_GAP)));
      },
      // Esc / BACK: pause, or resume when already paused. After the match it
      // goes straight back to the select screen.
      escape() {
        if (match.phase === 'over') return toSelect();
        if (paused) choose('resume');
        else pause();
      },
      pause,
    };
  };
})(window.AR = window.AR || {});
