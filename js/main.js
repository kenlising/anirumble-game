// Entry point: wires the canvas, keyboard, touch and sound to the screens (title, select, fight).
(function (AR) {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const keyboard = AR.createKeyboard(window, AR.allBoundKeys());
  const touch = AR.createTouch(canvas, {
    onBack: () => director.escape(),
    startActive: Boolean(window.matchMedia?.('(pointer: coarse)').matches), // phones and tablets
  });
  const controllers = [
    AR.createController(AR.combineSources(AR.keyboardSource(keyboard, AR.BINDINGS.p1), touch.held)),
    AR.createController(AR.keyboardSource(keyboard, AR.BINDINGS.p2)),
  ];
  const settings = AR.defaultSettings(); // mode, CPU difficulty and sound, set on the title screen
  const events = AR.createEvents();
  const sound = AR.createSoundPlayer({ settings });
  const director = AR.createDirector({
    env: {
      arena: AR.createArena(),
      hud: AR.createHud(),
      settings,
      events,                         // what happened, for sound
      rand: Math.random,              // CPU choices (tests pass a seeded one)
      touch,
      showBoxes: false,
    },
  });

  // Esc goes back a screen or pauses. M turns sound on/off.
  // ` (the key left of 1) shows hitboxes (red) and hurtboxes (blue).
  window.addEventListener('keydown', (e) => {
    sound.unlock(); // browsers only allow sound after the player presses something
    if (e.repeat) return;
    if (e.code === 'Escape') director.escape();
    if (e.code === 'KeyM') { settings.sound = !settings.sound; events.emit('menuMove'); }
    if (e.code === 'Backquote') director.env.showBoxes = !director.env.showBoxes;
  });
  window.addEventListener('pointerdown', sound.unlock);

  // Switching apps or tabs: let go of every finger and pause the fight.
  function away() {
    touch.release();
    director.pause();
  }
  window.addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); });

  function update() {
    touch.pad = director.usesPad();
    for (const { x, y } of touch.takeTaps()) director.tap(x, y);
    director.update(controllers.map((c) => c.poll()));
    keyboard.endStep();
    touch.endStep();
  }

  function render() {
    sound.play(events.drain());
    director.draw(ctx);
    if (touch.active) AR.drawTouchControls(ctx, touch, { showBack: director.canEscape() });
  }

  director.go('title');
  touch.pad = director.usesPad(); // menus first: no pad until a fight starts
  AR.createLoop({ update, render }).start();
})(window.AR = window.AR || {});
