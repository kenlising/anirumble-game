// Copyright (c) 2026 kenlising. All rights reserved. See LICENSE.
// Which keyboard keys control the player. Each action can have several keys:
// moving works with W A S D or the arrow keys.
(function (AR) {
  'use strict';

  // The last key of each action is the one shown on screen.
  AR.BINDINGS = Object.freeze({
    left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
    light: ['KeyF'], heavy: ['KeyG'], special1: ['KeyR'], special2: ['KeyT'], ultimate: ['KeyH'],
  });

  // The key shown on screen for an action, e.g. 'KeyR' -> 'R'.
  AR.keyLabel = (action) => AR.BINDINGS[action].at(-1).replace('Key', '');

  // Every key the game uses, so the page can stop arrows/space from scrolling.
  AR.allBoundKeys = () => new Set(Object.values(AR.BINDINGS).flat());
})(window.AR = window.AR || {});
