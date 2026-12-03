// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Which keyboard keys control which player. Each action can have several keys.
// Player 2 has numpad keys plus K/L/I/O/P for laptops without a numpad.
(function (AR) {
  'use strict';

  AR.BINDINGS = Object.freeze({
    p1: {
      left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
      light: ['KeyF'], heavy: ['KeyG'], special1: ['KeyR'], special2: ['KeyT'], ultimate: ['KeyH'],
    },
    p2: {
      left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
      light: ['Numpad1', 'KeyK'], heavy: ['Numpad2', 'KeyL'],
      special1: ['Numpad4', 'KeyI'], special2: ['Numpad5', 'KeyO'], ultimate: ['Numpad0', 'KeyP'],
    },
  });

  // The key shown on screen for an action (player 0 or 1): its last key,
  // e.g. 'KeyR' -> 'R'.
  AR.keyLabel = (player, action) =>
    Object.values(AR.BINDINGS)[player][action].at(-1).replace('Key', '');

  // Every key the game uses, so the page can stop arrows/space from scrolling.
  AR.allBoundKeys = () =>
    new Set(Object.values(AR.BINDINGS).flatMap((b) => Object.values(b).flat()));
})(window.AR = window.AR || {});
